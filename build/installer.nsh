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
