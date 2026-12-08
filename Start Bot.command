#!/bin/zsh
cd -- "${0:A:h}"
export PATH="/opt/homebrew/bin:$PATH"
npm start
echo '\nBot berhenti. Tekan Enter untuk menutup jendela.'
read
