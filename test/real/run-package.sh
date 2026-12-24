#!/bin/sh
# A real run of a packed package: installs it as a user gets it (install-package.sh), loads it
# with require and with import, and runs the examples of the website with it. npm run test:real
# runs it on the package it just packed; every pull request runs it on each version of Node.js
# that .github/pipeline.json names, on the package packed once.
#
#   sh test/real/run-package.sh <packed package, areacodes-<version>.tgz>

set -eu

sh test/real/install-package.sh "${1:?the packed package}"
# Next to node_modules, so require and import find the installed package by its name.
cp test/real/use.cjs test/real/use.mjs .real/
node .real/use.cjs
node .real/use.mjs
# The page on bluerival.com shows only code that runs and prints what it says.
node test/real/examples.mts .real/node_modules/areacodes
