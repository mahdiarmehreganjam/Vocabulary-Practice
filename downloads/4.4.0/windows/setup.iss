[Setup]
AppId=Mahdiar.VocabularyPractice.Desktop
AppName=Vocabulary Practice
AppVersion=4.4.0
VersionInfoVersion=4.4.0.1
AppPublisher=Mahdiar Mehregan Jam
AppPublisherURL=https://www.linkedin.com/in/mahdiar-mehreganjam/
AppUpdatesURL=https://github.com/mahdiarmehreganjam/Vocabulary-Practice/releases
DefaultDirName={localappdata}\Programs\Vocabulary Practice
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
DisableProgramGroupPage=yes
DisableDirPage=no
SetupIconFile=logo.ico
UninstallDisplayIcon={app}\logo.ico
LicenseFile=LICENSE.txt
WizardStyle=modern
Compression=lzma2/normal
SolidCompression=yes
OutputDir=dist
OutputBaseFilename=Vocabulary-Windows
[Tasks]
Name: desktopicon; Description: "Create a desktop shortcut"
[Files]
Source: "Vocabulary.jar"; DestDir: "{app}"
Source: "logo.ico"; DestDir: "{app}"
Source: "LICENSE.txt"; DestDir: "{app}"
Source: "runtime\jdk-21.0.13.1+2-jre\*"; DestDir: "{app}\runtime"; Flags: recursesubdirs createallsubdirs
[Icons]
Name: "{userprograms}\Vocabulary Practice"; Filename: "{app}\runtime\bin\javaw.exe"; Parameters: "-Dfile.encoding=UTF-8 -jar ""{app}\Vocabulary.jar"""; WorkingDir: "{app}"; IconFilename: "{app}\logo.ico"
Name: "{userdesktop}\Vocabulary Practice"; Filename: "{app}\runtime\bin\javaw.exe"; Parameters: "-Dfile.encoding=UTF-8 -jar ""{app}\Vocabulary.jar"""; WorkingDir: "{app}"; IconFilename: "{app}\logo.ico"; Tasks: desktopicon
[Run]
Filename: "{app}\runtime\bin\javaw.exe"; Parameters: "-Dfile.encoding=UTF-8 -jar ""{app}\Vocabulary.jar"""; WorkingDir: "{app}"; Description: "Open Vocabulary Practice"; Flags: nowait postinstall skipifsilent
