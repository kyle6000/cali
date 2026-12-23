!macro customUnInstall
  ${ifNotUpdated}
    RMDir /r "$APPDATA\Presenter Studio"
    RMDir /r "$LOCALAPPDATA\Presenter Studio"
    RMDir /r "$APPDATA\presenter-studio"
    RMDir /r "$LOCALAPPDATA\presenter-studio-updater"
  ${endIf}
!macroend
