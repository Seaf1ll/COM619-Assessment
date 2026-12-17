// Acceptance tests: a real browser uses the live Global Cuisine site
// the way a visitor would.

const API = "https://global-cuisine-api-production.up.railway.app/api";
const PASSWORD = "Cypress-Pass-123";

// A fresh email each run, so tests never clash with real accounts.
const stamp = Date.now();
const memberEmail = `cypress-member-${stamp}@example.com`;

// A tiny valid PNG, used as the dish photo.
const PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

function token() {
  return cy.window().its("localStorage").invoke("getItem", "token");
}

// Signs in through the real login form, and remembers the session.
function signIn(email: string) {
  cy.session(email, () => {
    cy.visit("/login.html");
    cy.get("#email").type(email);
    cy.get("#password").type(PASSWORD, { log: false });
    cy.get("#login-form button[type='submit']").click();
    token().should("not.be.null");
  });
}

describe("Global Cuisine acceptance tests", () => {
  // One member account made through the API, used by the later tests.
  before(() => {
    cy.request("POST", `${API}/auth/register`, {
      fullName: "Cypress Member",
      email: memberEmail,
      password: PASSWORD,
    });
  });

  it("lets a visitor join with a new account", () => {
    cy.visit("/join.html");
    cy.get("#fullName").type("Cypress Visitor");
    cy.get("#email").type(`cypress-join-${stamp}@example.com`);
    cy.get("#password").type(PASSWORD, { log: false });
    cy.get("#confirmPassword").type(PASSWORD, { log: false });
    cy.get("#join-form button[type='submit']").click();
    token().should("not.be.null");
  });

  it("shows an error for a wrong password", () => {
    cy.visit("/login.html");
    cy.get("#email").type(memberEmail);
    cy.get("#password").type("Wrong-Password-1", { log: false });
    cy.get("#login-form button[type='submit']").click();
    cy.get("#form-error").should("not.be.empty");
    token().should("be.null");
  });

  it("lets a member sign in", () => {
    cy.visit("/login.html");
    cy.get("#email").type(memberEmail);
    cy.get("#password").type(PASSWORD, { log: false });
    cy.get("#login-form button[type='submit']").click();
    token().should("not.be.null");
  });

  it("lets a member add a private recipe with a photo", () => {
    const recipeName = `Cypress test dish ${stamp}`;
    signIn(memberEmail);
    cy.visit("/addRecipe.html");

    cy.get("#name").type(recipeName);
    cy.get("#description").type("A test recipe made by the acceptance tests.");
    cy.get("#minutes").type("20");

    // The cuisine and meal type lists load from the API, so wait for them.
    cy.get("#cuisine option").should("have.length.greaterThan", 1);
    cy.get("#cuisine").select(1);
    cy.get("input[data-type='meal']").first().check();
    cy.get("input[name='privacy'][value='private']").check();

    cy.get("#photo").selectFile({
      contents: Cypress.Buffer.from(PNG_BASE64, "base64"),
      fileName: "dish.png",
      mimeType: "image/png",
    });

    cy.get(".ingredient-row")
      .first()
      .within(() => {
        cy.get(".ing-quantity").type("200");
        cy.get(".ing-unit").type("g");
        cy.get(".ing-name").type("Rice");
      });
    cy.get(".step-text").first().type("Cook the rice until soft.");

    cy.contains("button", "Publish Recipe").click();

    // The site opens the new recipe's page, which shows the title.
    cy.location("pathname").should("match", /recipedetails/i);
    cy.contains(recipeName);
  });
});
