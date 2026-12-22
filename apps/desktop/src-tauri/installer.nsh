; Opened straight from the installer, Sinai had a blank icon in the taskbar until the next sign-in:
; Windows had looked for the new shortcut's icon too early and kept what it found. This tells it to
; look again (SHCNE_ASSOCCHANGED, waiting until it has).
!macro NSIS_HOOK_POSTINSTALL
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0x1000, p 0, p 0)'
!macroend
