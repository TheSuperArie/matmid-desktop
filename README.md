# מתמיד - תוכנה למחשב (Windows)

**הורדה:** [Matmid-Setup.exe](https://github.com/TheSuperArie/matmid-desktop/releases/latest/download/Matmid-Setup.exe)

כל שינוי ב-main נבנה אוטומטית (GitHub Actions) ומתפרסם כגרסה חדשה.

קוד התוכנה:
- `main.js` - Electron: חלון, אייקון ליד השעון, הפעלה עם ווינדוס, התראות, מספר על האייקון
- `local/` - מצב מקומי (בלי חשבון, אופליין): הספקים, יעדים, לוח שנה עברי, התראות
- `welcome.html` - בחירה בין התחברות עם גוגל למצב מקומי
- `installer.nsi` - המתקין (makensis)

בנייה (לינוקס): `npm install && npm run dist && makensis installer.nsi` → `dist/Matmid-Setup.exe`
