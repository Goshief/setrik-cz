@echo off
REM Spusti dev server vzdy z teto slozky (setrik) - nespoustet z Desktopu.
cd /d "%~dp0"
echo Spoustim: npm run dev
echo Adresa: http://localhost:3000
echo.
npm run dev
pause
