; "Open with IngUn" in the right-click menu for any file or folder. Default apps are left alone.
!macro customInstall
  WriteRegStr SHCTX "Software\Classes\*\shell\IngUnTextEditor" "" "Open with IngUn"
  WriteRegStr SHCTX "Software\Classes\*\shell\IngUnTextEditor" "Icon" "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
  WriteRegStr SHCTX "Software\Classes\*\shell\IngUnTextEditor\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" "%1"'
  WriteRegStr SHCTX "Software\Classes\Directory\shell\IngUnTextEditor" "" "Open with IngUn"
  WriteRegStr SHCTX "Software\Classes\Directory\shell\IngUnTextEditor" "Icon" "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
  WriteRegStr SHCTX "Software\Classes\Directory\shell\IngUnTextEditor\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" "%1"'
!macroend
!macro customUnInstall
  DeleteRegKey SHCTX "Software\Classes\*\shell\IngUnTextEditor"
  DeleteRegKey SHCTX "Software\Classes\Directory\shell\IngUnTextEditor"
!macroend

; Double-clicked, the setup program unpacks the app to a temporary folder and starts it with --setup.
; The app then shows the installer (electron/setup.ts) and runs this program again with /S for the
; actual work. Silent installs and updates skip the screens, and /CLASSIC shows NSIS's own.
!macro preInit
  !ifndef BUILD_UNINSTALLER
    ${GetParameters} $R0
    ClearErrors
    ${GetOptions} $R0 "/CLASSIC" $R1
    ${If} ${Errors}
    ${AndIfNot} ${Silent}
    ${AndIfNot} ${isUpdated}
    ${AndIfNot} ${UAC_IsInnerInstance}
      SetRegView 64
      StrCpy $R2 "1"
      StrCpy $R3 "0"
      ReadRegStr $R4 HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation
      ${If} $R4 == ""
        ReadRegStr $R4 HKLM "${INSTALL_REGISTRY_KEY}" InstallLocation
        ${If} $R4 == ""
          StrCpy $R2 "0"
          StrCpy $R4 "$LOCALAPPDATA\Programs\${APP_FILENAME}"
        ${Else}
          StrCpy $R3 "1"
        ${EndIf}
      ${EndIf}

      ; Unpacking takes a few seconds, so a picture says that something is happening.
      InitPluginsDir
      File "/oname=$PLUGINSDIR\splash.bmp" "${BUILD_RESOURCES_DIR}\splash.bmp"
      System::Call 'user32::GetSystemMetrics(i 0) i.R5'
      System::Call 'user32::GetSystemMetrics(i 1) i.R6'
      IntOp $R5 $R5 - 420
      IntOp $R5 $R5 / 2
      IntOp $R6 $R6 - 150
      IntOp $R6 $R6 / 2
      System::Call 'user32::CreateWindowExW(i 0x88, w "STATIC", w "", i 0x9000000E, i R5, i R6, i 420, i 150, p 0, p 0, p 0, p 0) p.R7'
      System::Call 'user32::LoadImageW(p 0, w "$PLUGINSDIR\splash.bmp", i 0, i 0, i 0, i 0x10) p.R8'
      SendMessage $R7 0x172 0 $R8
      System::Call 'user32::UpdateWindow(p R7)'

      !ifdef COMPRESS
        SetCompress off
      !endif
      !ifdef APP_ARM64
        File "/oname=$PLUGINSDIR\ui.7z" "${APP_ARM64}"
      !else
        File "/oname=$PLUGINSDIR\ui.7z" "${APP_64}"
      !endif
      !ifdef COMPRESS
        SetCompress "${COMPRESS}"
      !endif
      SetOutPath "$PLUGINSDIR\ui"
      Nsis7z::Extract "$PLUGINSDIR\ui.7z"
      SetOutPath "$PLUGINSDIR"
      Delete "$PLUGINSDIR\ui.7z"
      ; Another name, or the installation would close these screens as a running copy of the app.
      Rename "$PLUGINSDIR\ui\${APP_EXECUTABLE_FILENAME}" "$PLUGINSDIR\ui\IngUn Setup.exe"
      System::Call 'user32::AllowSetForegroundWindow(i -1)'
      ${StdUtils.ExecShellWaitEx} $R0 $R1 "$PLUGINSDIR\ui\IngUn Setup.exe" "open" '--setup "--exe=$EXEPATH" "--dir=$R4" --old=$R2 --all=$R3'
      ${If} $R0 == "ok"
        StrCpy $R5 0
        ${Do}
          Sleep 100
          IntOp $R5 $R5 + 1
          FindWindow $R6 "Chrome_WidgetWin_1" "${PRODUCT_NAME}"
          ${If} $R5 > 100
            ${Break}
          ${EndIf}
        ${LoopUntil} $R6 <> 0
      ${EndIf}
      System::Call 'user32::DestroyWindow(p R7)'
      ${If} $R0 == "ok"
        ${StdUtils.WaitForProcEx} $R2 $R1
        ${If} $R2 == 0
          Sleep 500
          SetOutPath "$TEMP"
          SetErrorLevel 0
          Quit
        ${EndIf}
      ${EndIf}
      ; If the screens could not run, NSIS's own take over.
    ${EndIf}
  !endif
!macroend
