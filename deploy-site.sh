#!/bin/sh
# Builds the frontend, collects only the public website files into
# site-deploy/ and publishes them to Netlify.
set -e
npm run build
rm -rf site-deploy
mkdir site-deploy
cp *.html styles.css site-deploy/
cp -r css dist assets site-deploy/
npx netlify-cli deploy --prod --dir=site-deploy
