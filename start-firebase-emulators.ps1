$ErrorActionPreference = 'Stop'

if (-not (Get-Command firebase -ErrorAction SilentlyContinue)) {
  throw "Firebase CLI is required. Install it with: npm install -g firebase-tools"
}
if (-not (Get-Command java -ErrorAction SilentlyContinue)) {
  throw 'A Java 21 JDK is required by the Firestore Emulator. Install it, then reopen PowerShell.'
}

$ports = @(8080, 9099, 4000)
$occupied = Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue |
  Where-Object { $ports -contains $_.LocalPort } |
  Select-Object -ExpandProperty LocalPort -Unique
if ($occupied) {
  throw "Emulator port(s) already in use: $($occupied -join ', '). Stop those local services before starting Firebase emulators."
}

Set-Location -LiteralPath $PSScriptRoot
firebase emulators:start --project demo-kharchaai-local --only auth,firestore
