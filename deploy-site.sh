#!/bin/sh
# Builds the frontend and collects only the public website files
# into site-deploy/, ready to drag onto Netlify.
set -e
npm run build
rm -rf site-deploy
mkdir site-deploy
cp *.html styles.css site-deploy/
cp -r css dist assets site-deploy/
echo "Done. Drag the site-deploy folder onto Netlify."
