; מתקין של "מתמיד - לוח הספקים" (בלי הרשאות מנהל, לתיקיית המשתמש)
Unicode true
SetCompressor /SOLID lzma
RequestExecutionLevel user

!define APPNAME "Matmid"
!define DISPLAYNAME "מתמיד - לוח הספקים"
!define VERSION "1.0.0"
!define UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Matmid"

Name "${DISPLAYNAME}"
OutFile "dist\Matmid-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\Matmid"
Icon "build\icon.ico"
UninstallIcon "build\icon.ico"
BrandingText "מתמיד"
ShowInstDetails nevershow

VIProductVersion "1.0.0.0"
VIAddVersionKey "ProductName" "Matmid"
VIAddVersionKey "FileDescription" "Matmid installer"
VIAddVersionKey "CompanyName" "TheSuperArie"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"

!include "MUI2.nsh"
!define MUI_ICON "build\icon.ico"
!define MUI_UNICON "build\icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Matmid.exe"
!define MUI_FINISHPAGE_RUN_TEXT "פתח את מתמיד עכשיו"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Hebrew"

Section "Install"
  ; סוגר גרסה פתוחה לפני עדכון
  nsExec::Exec 'taskkill /F /IM Matmid.exe'
  Sleep 500
  SetOutPath "$INSTDIR"
  File /r "dist\win-unpacked\*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"

  CreateShortCut "$DESKTOP\מתמיד.lnk" "$INSTDIR\Matmid.exe" "" "$INSTDIR\Matmid.exe" 0
  CreateShortCut "$SMPROGRAMS\מתמיד.lnk" "$INSTDIR\Matmid.exe" "" "$INSTDIR\Matmid.exe" 0

  WriteRegStr HKCU "${UNINSTKEY}" "DisplayName" "${DISPLAYNAME}"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINSTKEY}" "Publisher" "TheSuperArie"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayIcon" "$INSTDIR\Matmid.exe"
  WriteRegStr HKCU "${UNINSTKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${UNINSTKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINSTKEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /F /IM Matmid.exe'
  Sleep 500
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "com.superarie.matmid"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Matmid"
  Delete "$DESKTOP\מתמיד.lnk"
  Delete "$SMPROGRAMS\מתמיד.lnk"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UNINSTKEY}"
SectionEnd
