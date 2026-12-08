#!/bin/zsh
cd -- "${0:A:h}"
/opt/homebrew/bin/node scripts/setup.js
echo '\nTekan Enter untuk menutup jendela.'
read
