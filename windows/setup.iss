[Setup]
AppId={{61D346BB-9709-418C-8E30-8CF05F58DE27}
AppName=ReelPilot
AppVersion={#ProductVersion}
AppPublisher=ReelPilot contributors
AppVerName=ReelPilot {#ProductVersion}
VersionInfoVersion={#ProductVersion}.0
VersionInfoCompany=ReelPilot contributors
VersionInfoDescription=ReelPilot Windows Setup
VersionInfoProductName=ReelPilot
DefaultDirName={localappdata}\Programs\ReelPilot
DefaultGroupName=ReelPilot
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
WizardStyle=modern dynamic
DisableWelcomePage=no
LicenseFile={#Payload}\LICENSE.txt
OutputDir={#ReleaseDir}
OutputBaseFilename=ReelPilot-{#ProductVersion}-windows-x64-setup
SetupIconFile={#AppIcon}
UninstallDisplayIcon={app}\ReelPilot.exe
AppMutex=Local\ReelPilot.61d346bb-9709-418c-8e30-8cf05f58de27
Compression=lzma2/normal
SolidCompression=yes
CloseApplications=no
RestartApplications=no
AllowNoIcons=yes

[Messages]
WelcomeLabel2=Schedule YouTube Shorts and Instagram Reels from your computer.%n%nReelPilot includes its own runtime. Your videos and settings stay in your Windows profile. Connect your accounts after setup.%n%nStop any running copy before installing an update.
FinishedLabel=ReelPilot is ready. It opens in your browser and keeps scheduling from the notification area. Keep your computer awake and online for scheduled uploads.

[Tasks]
Name: "desktopicon"; Description: "Create a &desktop shortcut"; GroupDescription: "Shortcuts"; Flags: unchecked

[Files]
Source: "{#Payload}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\ReelPilot"; Filename: "{app}\ReelPilot.exe"; WorkingDir: "{app}"
Name: "{userdesktop}\ReelPilot"; Filename: "{app}\ReelPilot.exe"; WorkingDir: "{app}"; Tasks: desktopicon

[Run]
Filename: "{app}\ReelPilot.exe"; Description: "Open ReelPilot"; Flags: nowait postinstall skipifsilent
