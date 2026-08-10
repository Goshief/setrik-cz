@echo off
REM Spusť tento soubor dvojklikem – otevře dev server v této složce (setrik).
cd /d "%~dp0"
if not exist "package.json" (
  echo.
  echo CHYBA: package.json neni v teto slozce.
  echo Tento soubor musi lezet ve slozce projektu setrik.
  echo.
  pause
  exit /b 1
)
echo Spoustim Setrik: npm run dev
echo Adresar: %CD%
echo Otevri v prohlizeci: http://localhost:3000
echo.
npm run dev
