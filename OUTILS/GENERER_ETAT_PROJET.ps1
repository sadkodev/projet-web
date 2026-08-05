param(
    [string]$ProjectPath = "C:\Users\malri\dev-quebec",
    [string]$OutputRoot = ""
)

$ErrorActionPreference = "Stop"
try { chcp.com 65001 | Out-Null } catch {}
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$Utf8Bom = New-Object System.Text.UTF8Encoding($true)

function Write-Utf8File {
    param(
        [Parameter(Mandatory = $true)][string]$Path,
        [Parameter(Mandatory = $true)][AllowEmptyString()][string]$Content
    )

    $Parent = Split-Path -Parent $Path
    if ($Parent -and -not (Test-Path -LiteralPath $Parent -PathType Container)) {
        New-Item -ItemType Directory -Path $Parent -Force | Out-Null
    }

    [System.IO.File]::WriteAllText($Path, $Content, $script:Utf8Bom)
}

function Invoke-CommandText {
    param(
        [Parameter(Mandatory = $true)][string]$Command,
        [string[]]$Arguments = @()
    )

    try {
        $Result = & $Command @Arguments 2>&1 | Out-String
        if ([string]::IsNullOrWhiteSpace($Result)) {
            return "(aucune sortie)"
        }
        return $Result.Trim()
    }
    catch {
        return "Indisponible : $($_.Exception.Message)"
    }
}

function Get-RelativePathSafe {
    param(
        [Parameter(Mandatory = $true)][string]$BasePath,
        [Parameter(Mandatory = $true)][string]$FullPath
    )

    $Base = [System.IO.Path]::GetFullPath($BasePath).TrimEnd('\') + '\'
    $Full = [System.IO.Path]::GetFullPath($FullPath)
    $BaseUri = New-Object -TypeName System.Uri -ArgumentList $Base
    $FullUri = New-Object -TypeName System.Uri -ArgumentList $Full
    return [System.Uri]::UnescapeDataString($BaseUri.MakeRelativeUri($FullUri).ToString()).Replace('/', '\')
}

function Test-ExcludedPath {
    param([Parameter(Mandatory = $true)][string]$RelativePath)

    $Normalized = '\' + $RelativePath.Replace('/', '\').TrimStart('\') + '\'
    $ExcludedSegments = @(
        '\node_modules\',
        '\dist\',
        '\.angular\',
        '\.git\',
        '\.firebase\',
        '\coverage\',
        '\_sauvegardes\',
        '\_rapports_etat\'
    )

    foreach ($Segment in $ExcludedSegments) {
        if ($Normalized.IndexOf($Segment, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) {
            return $true
        }
    }

    $Name = [System.IO.Path]::GetFileName($RelativePath)
    $SensitivePatterns = @(
        '.env', '.env.*',
        '*serviceaccount*.json', '*service-account*.json',
        '*firebase-adminsdk*.json', '*credentials*.json', '*secrets*.json',
        '*.pem', '*.pfx', '*.p12', '*.key', '*.keystore', '*.jks',
        'id_rsa', 'id_rsa.pub'
    )

    foreach ($Pattern in $SensitivePatterns) {
        if ($Name -like $Pattern) {
            return $true
        }
    }

    return $false
}

function Test-SourceFile {
    param([Parameter(Mandatory = $true)][System.IO.FileInfo]$File)

    $AllowedExtensions = @(
        '.ts', '.tsx', '.js', '.mjs', '.cjs',
        '.html', '.scss', '.sass', '.css',
        '.json', '.md', '.txt', '.ps1', '.rules',
        '.xml', '.yaml', '.yml', '.svg', '.ico'
    )

    if ($AllowedExtensions -contains $File.Extension.ToLowerInvariant()) {
        return $true
    }

    $AllowedNames = @(
        '.firebaserc', '.gitignore', '.editorconfig', '.prettierrc',
        'LICENSE', 'Dockerfile'
    )

    return $AllowedNames -contains $File.Name
}

function Get-SanitizedText {
    param(
        [Parameter(Mandatory = $true)][string]$Path,
        [Parameter(Mandatory = $true)][string]$RelativePath
    )

    $Content = Get-Content -LiteralPath $Path -Raw
    $ShouldSanitize = $RelativePath -match '(?i)(^|\\)environments?(\\|$)' -or
                      $RelativePath -match '(?i)(firebase|config|credential|secret|token)'

    if (-not $ShouldSanitize) {
        return $Content
    }

    $Keys = @(
        'apiKey', 'appId', 'messagingSenderId', 'measurementId',
        'clientSecret', 'privateKey', 'password', 'accessToken',
        'refreshToken', 'token', 'secret'
    )

    foreach ($Key in $Keys) {
        $JsonPattern = '(?im)(["'']?' + [regex]::Escape($Key) + '["'']?\s*[:=]\s*["''])[^"'']*(["''])'
        $Content = [regex]::Replace($Content, $JsonPattern, '${1}***MASQUE***${2}')
    }

    $Content = [regex]::Replace(
        $Content,
        '(?im)(-----BEGIN [^-]+-----).*?(-----END [^-]+-----)',
        '${1}`r`n***MASQUE***`r`n${2}',
        [System.Text.RegularExpressions.RegexOptions]::Singleline
    )

    return $Content
}

if (-not (Test-Path -LiteralPath $ProjectPath -PathType Container)) {
    throw "Le dossier du projet est introuvable : $ProjectPath"
}

$ProjectPath = (Resolve-Path -LiteralPath $ProjectPath).Path
$PackagePath = Join-Path $ProjectPath 'package.json'
$AngularPath = Join-Path $ProjectPath 'angular.json'

if (-not (Test-Path -LiteralPath $PackagePath -PathType Leaf)) {
    throw "package.json est introuvable."
}
if (-not (Test-Path -LiteralPath $AngularPath -PathType Leaf)) {
    throw "angular.json est introuvable."
}

$Package = Get-Content -LiteralPath $PackagePath -Raw | ConvertFrom-Json
$Angular = Get-Content -LiteralPath $AngularPath -Raw | ConvertFrom-Json

if ($Package.name -ne 'dev-quebec') {
    throw "Le projet detecte est '$($Package.name)' au lieu de 'dev-quebec'."
}
if ($Angular.projects.PSObject.Properties.Name -notcontains 'dev-quebec') {
    throw "angular.json ne contient pas le projet Angular 'dev-quebec'."
}

if ([string]::IsNullOrWhiteSpace($OutputRoot)) {
    $OutputRoot = Join-Path $ProjectPath '_rapports_etat'
}

$Timestamp = Get-Date -Format 'yyyy-MM-dd-HHmmss'
$ReportName = "dev-quebec-etat-$Timestamp"
$ReportPath = Join-Path $OutputRoot $ReportName
$SnapshotPath = Join-Path $ReportPath 'instantane-source'
$ZipPath = Join-Path $OutputRoot "$ReportName.zip"

New-Item -ItemType Directory -Path $SnapshotPath -Force | Out-Null

$AllFiles = Get-ChildItem -LiteralPath $ProjectPath -Recurse -File -Force -ErrorAction SilentlyContinue
$ProjectFiles = New-Object System.Collections.Generic.List[System.IO.FileInfo]
$ExcludedFiles = New-Object System.Collections.Generic.List[object]

foreach ($File in $AllFiles) {
    $RelativePath = Get-RelativePathSafe -BasePath $ProjectPath -FullPath $File.FullName

    if (Test-ExcludedPath -RelativePath $RelativePath) {
        $ExcludedFiles.Add([pscustomobject]@{
            Chemin = $RelativePath
            Raison = 'dossier genere, sauvegarde ou fichier sensible'
            Taille = $File.Length
        })
        continue
    }

    if (-not (Test-SourceFile -File $File)) {
        $ExcludedFiles.Add([pscustomobject]@{
            Chemin = $RelativePath
            Raison = 'format binaire ou non essentiel au diagnostic'
            Taille = $File.Length
        })
        continue
    }

    if ($File.Length -gt 10MB) {
        $ExcludedFiles.Add([pscustomobject]@{
            Chemin = $RelativePath
            Raison = 'fichier de plus de 10 Mo'
            Taille = $File.Length
        })
        continue
    }

    $ProjectFiles.Add($File)
}

$Manifest = New-Object System.Collections.Generic.List[object]
foreach ($File in $ProjectFiles) {
    $RelativePath = Get-RelativePathSafe -BasePath $ProjectPath -FullPath $File.FullName
    $TargetPath = Join-Path $SnapshotPath $RelativePath
    $TargetDirectory = Split-Path -Parent $TargetPath
    New-Item -ItemType Directory -Path $TargetDirectory -Force | Out-Null

    $IsSanitized = $RelativePath -match '(?i)(^|\\)environments?(\\|$)' -or
                   $RelativePath -match '(?i)(firebase|config|credential|secret|token)'

    if ($IsSanitized) {
        $Sanitized = Get-SanitizedText -Path $File.FullName -RelativePath $RelativePath
        Write-Utf8File -Path $TargetPath -Content $Sanitized
    }
    else {
        Copy-Item -LiteralPath $File.FullName -Destination $TargetPath -Force
    }

    $CopiedFile = Get-Item -LiteralPath $TargetPath
    $Hash = (Get-FileHash -LiteralPath $TargetPath -Algorithm SHA256).Hash
    $Manifest.Add([pscustomobject]@{
        Chemin = $RelativePath
        Taille = $CopiedFile.Length
        ModifieLe = $File.LastWriteTime.ToString('yyyy-MM-dd HH:mm:ss')
        SHA256 = $Hash
        Sanitise = $IsSanitized
    })
}

$ManifestPath = Join-Path $ReportPath 'MANIFESTE_SOURCES.csv'
$Manifest | Sort-Object Chemin | Export-Csv -LiteralPath $ManifestPath -NoTypeInformation -Encoding UTF8
$ExcludedFiles | Sort-Object Chemin | Export-Csv -LiteralPath (Join-Path $ReportPath 'FICHIERS_EXCLUS.csv') -NoTypeInformation -Encoding UTF8

$TreeLines = New-Object System.Collections.Generic.List[string]
$TreeLines.Add("Projet : $ProjectPath")
$TreeLines.Add('')
foreach ($Item in ($ProjectFiles | Sort-Object FullName)) {
    $RelativePath = Get-RelativePathSafe -BasePath $ProjectPath -FullPath $Item.FullName
    $TreeLines.Add($RelativePath)
}
Write-Utf8File -Path (Join-Path $ReportPath 'ARBORESCENCE_SOURCE.txt') -Content ($TreeLines -join [Environment]::NewLine)

$RecentLines = $ProjectFiles |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 75 |
    ForEach-Object {
        $RelativePath = Get-RelativePathSafe -BasePath $ProjectPath -FullPath $_.FullName
        '{0} | {1,10} octets | {2}' -f $_.LastWriteTime.ToString('yyyy-MM-dd HH:mm:ss'), $_.Length, $RelativePath
    }
Write-Utf8File -Path (Join-Path $ReportPath 'FICHIERS_RECENTS.txt') -Content (($RecentLines | Out-String).Trim())

$GitStatus = 'Depot Git non detecte.'
$GitBranch = 'Non disponible'
$GitLog = 'Non disponible'
if ((Test-Path -LiteralPath (Join-Path $ProjectPath '.git') -PathType Container) -and (Get-Command git -ErrorAction SilentlyContinue)) {
    $GitStatus = Invoke-CommandText -Command 'git' -Arguments @('-C', $ProjectPath, 'status', '--short', '--branch')
    $GitBranch = Invoke-CommandText -Command 'git' -Arguments @('-C', $ProjectPath, 'branch', '--show-current')
    $GitLog = Invoke-CommandText -Command 'git' -Arguments @('-C', $ProjectPath, 'log', '-5', '--date=iso', '--pretty=format:%h | %ad | %an | %s')
}
Write-Utf8File -Path (Join-Path $ReportPath 'ETAT_GIT.txt') -Content @"
Branche
=======
$GitBranch

Etat
====
$GitStatus

Derniers commits
===============
$GitLog
"@

$NodeVersion = if (Get-Command node -ErrorAction SilentlyContinue) { Invoke-CommandText -Command 'node' -Arguments @('--version') } else { 'Node.js non detecte' }
$NpmCommand = if (Get-Command npm.cmd -ErrorAction SilentlyContinue) { 'npm.cmd' } elseif (Get-Command npm -ErrorAction SilentlyContinue) { 'npm' } else { '' }
$NpmVersion = if ($NpmCommand) { Invoke-CommandText -Command $NpmCommand -Arguments @('--version') } else { 'npm non detecte' }
$FirebaseVersion = if (Get-Command firebase.cmd -ErrorAction SilentlyContinue) {
    Invoke-CommandText -Command 'firebase.cmd' -Arguments @('--version')
}
elseif (Get-Command firebase -ErrorAction SilentlyContinue) {
    Invoke-CommandText -Command 'firebase' -Arguments @('--version')
}
else {
    'Firebase CLI globale non detectee; npx n a pas ete lance.'
}

$OsDescription = 'Non disponible'
try {
    $Os = Get-CimInstance Win32_OperatingSystem
    $OsDescription = "$($Os.Caption) $($Os.Version) - $($Os.OSArchitecture)"
}
catch {
    $OsDescription = [System.Environment]::OSVersion.VersionString
}

$FirebaseProject = 'Non determine'
$FirebasercPath = Join-Path $ProjectPath '.firebaserc'
if (Test-Path -LiteralPath $FirebasercPath -PathType Leaf) {
    try {
        $Firebaserc = Get-Content -LiteralPath $FirebasercPath -Raw | ConvertFrom-Json
        $FirebaseProject = [string]$Firebaserc.projects.default
    }
    catch {
        $FirebaseProject = "Erreur de lecture : $($_.Exception.Message)"
    }
}

$HostingPublic = 'Non determine'
$FirebaseJsonPath = Join-Path $ProjectPath 'firebase.json'
if (Test-Path -LiteralPath $FirebaseJsonPath -PathType Leaf) {
    try {
        $FirebaseJson = Get-Content -LiteralPath $FirebaseJsonPath -Raw | ConvertFrom-Json
        $HostingPublic = [string]$FirebaseJson.hosting.public
    }
    catch {
        $HostingPublic = "Erreur de lecture : $($_.Exception.Message)"
    }
}

$HostingPath = if ($HostingPublic -and $HostingPublic -ne 'Non determine') { Join-Path $ProjectPath $HostingPublic } else { '' }
$HostingExists = $false
$HostingIndexExists = $false
$HostingFileCount = 0
$HostingSize = 0
if ($HostingPath -and (Test-Path -LiteralPath $HostingPath -PathType Container)) {
    $HostingExists = $true
    $HostingIndexExists = Test-Path -LiteralPath (Join-Path $HostingPath 'index.html') -PathType Leaf
    $HostingFiles = Get-ChildItem -LiteralPath $HostingPath -Recurse -File -ErrorAction SilentlyContinue
    $HostingFileCount = @($HostingFiles).Count
    $HostingSize = ($HostingFiles | Measure-Object Length -Sum).Sum
    if ($null -eq $HostingSize) { $HostingSize = 0 }
}

$BackupLines = @('Aucune sauvegarde detectee.')
$BackupRoot = Join-Path $ProjectPath '_sauvegardes'
if (Test-Path -LiteralPath $BackupRoot -PathType Container) {
    $BackupLines = Get-ChildItem -LiteralPath $BackupRoot -Directory -ErrorAction SilentlyContinue |
        Sort-Object LastWriteTime -Descending |
        Select-Object -First 20 |
        ForEach-Object { '{0} | {1}' -f $_.LastWriteTime.ToString('yyyy-MM-dd HH:mm:ss'), $_.Name }
    if (@($BackupLines).Count -eq 0) {
        $BackupLines = @('Dossier present, mais aucune sauvegarde detectee.')
    }
}

$Routes = @('Aucune route detectee.')
$RoutesPath = Join-Path $ProjectPath 'src\app\app.routes.ts'
if (Test-Path -LiteralPath $RoutesPath -PathType Leaf) {
    $RouteContent = Get-Content -LiteralPath $RoutesPath -Raw
    $RouteMatches = [regex]::Matches($RouteContent, 'path\s*:\s*[''"]([^''"]*)[''"]')
    $Routes = $RouteMatches | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique
    if (@($Routes).Count -eq 0) { $Routes = @('Aucune route detectee.') }
}

$TodoLines = @('Aucun TODO ou FIXME detecte.')
$TextSourceFiles = $ProjectFiles | Where-Object { $_.Extension.ToLowerInvariant() -in @('.ts', '.html', '.scss', '.css', '.js', '.md') }
$TodoMatches = $TextSourceFiles | Select-String -Pattern 'TODO|FIXME' -SimpleMatch:$false -ErrorAction SilentlyContinue
if ($TodoMatches) {
    $TodoLines = $TodoMatches | Select-Object -First 100 | ForEach-Object {
        $RelativePath = Get-RelativePathSafe -BasePath $ProjectPath -FullPath $_.Path
        "${RelativePath}:$($_.LineNumber) | $($_.Line.Trim())"
    }
}

$ComponentCount = @($ProjectFiles | Where-Object { $_.Name -like '*.component.ts' }).Count
$ServiceCount = @($ProjectFiles | Where-Object { $_.Name -like '*.service.ts' }).Count
$GuardCount = @($ProjectFiles | Where-Object { $_.Name -like '*.guard.ts' }).Count
$SpecCount = @($ProjectFiles | Where-Object { $_.Name -like '*.spec.ts' }).Count
$TsCount = @($ProjectFiles | Where-Object { $_.Extension -eq '.ts' }).Count
$HtmlCount = @($ProjectFiles | Where-Object { $_.Extension -eq '.html' }).Count
$StyleCount = @($ProjectFiles | Where-Object { $_.Extension -in @('.scss', '.css', '.sass') }).Count

$DependencyLines = @()
if ($Package.dependencies) {
    $DependencyLines += 'Dependances :'
    $DependencyLines += $Package.dependencies.PSObject.Properties | Sort-Object Name | ForEach-Object { "- $($_.Name) : $($_.Value)" }
}
if ($Package.devDependencies) {
    $DependencyLines += ''
    $DependencyLines += 'Dependances de developpement :'
    $DependencyLines += $Package.devDependencies.PSObject.Properties | Sort-Object Name | ForEach-Object { "- $($_.Name) : $($_.Value)" }
}

$ScriptLines = @('Aucun script npm detecte.')
if ($Package.scripts) {
    $ScriptLines = $Package.scripts.PSObject.Properties | Sort-Object Name | ForEach-Object { "- $($_.Name) : $($_.Value)" }
}

$Report = @"
ETAT DU PROJET DEVELOPPEUR QUEBEC
=================================

Rapport genere le : $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss K')
Projet : $ProjectPath
Nom npm : $($Package.name)
Version npm : $($Package.version)
Projet Firebase : $FirebaseProject

IMPORTANT
---------
- Aucun test, build ou deploiement n a ete lance.
- Les dossiers generes et les fichiers sensibles sont exclus.
- Les configurations pouvant contenir des identifiants sont sanitisees dans l instantane.
- Le ZIP genere peut etre transmis a ChatGPT pour repartir de l etat reel du projet.

ENVIRONNEMENT
-------------
Ordinateur : $env:COMPUTERNAME
Utilisateur Windows : $env:USERNAME
Systeme : $OsDescription
PowerShell : $($PSVersionTable.PSVersion)
Node.js : $NodeVersion
npm : $NpmVersion
Firebase CLI : $FirebaseVersion

STRUCTURE DU CODE
-----------------
Fichiers inclus dans l instantane : $($Manifest.Count)
Fichiers exclus : $($ExcludedFiles.Count)
Fichiers TypeScript : $TsCount
Composants Angular : $ComponentCount
Services Angular : $ServiceCount
Guards Angular : $GuardCount
Tests spec : $SpecCount
Templates HTML : $HtmlCount
Fichiers de styles : $StyleCount
node_modules present : $(Test-Path -LiteralPath (Join-Path $ProjectPath 'node_modules') -PathType Container)
package-lock.json present : $(Test-Path -LiteralPath (Join-Path $ProjectPath 'package-lock.json') -PathType Leaf)

FIREBASE ET BUILD
-----------------
Chemin Hosting configure : $HostingPublic
Dossier Hosting present : $HostingExists
index.html present : $HostingIndexExists
Nombre de fichiers dans le build : $HostingFileCount
Taille du build : $HostingSize octets
firestore.rules present : $(Test-Path -LiteralPath (Join-Path $ProjectPath 'firestore.rules') -PathType Leaf)
firestore.indexes.json present : $(Test-Path -LiteralPath (Join-Path $ProjectPath 'firestore.indexes.json') -PathType Leaf)

ROUTES ANGULAR
--------------
$($Routes -join [Environment]::NewLine)

SCRIPTS NPM
-----------
$($ScriptLines -join [Environment]::NewLine)

DEPENDANCES DECLAREES
---------------------
$($DependencyLines -join [Environment]::NewLine)

DERNIERS CORRECTIFS SAUVEGARDES
-------------------------------
$($BackupLines -join [Environment]::NewLine)

TODO ET FIXME
-------------
$($TodoLines -join [Environment]::NewLine)

FICHIERS PRODUITS
-----------------
- ETAT_PROJET.txt : ce rapport
- ETAT_PROJET.json : donnees principales lisibles par machine
- ETAT_GIT.txt : branche, modifications et derniers commits
- ARBORESCENCE_SOURCE.txt : liste des fichiers sources
- FICHIERS_RECENTS.txt : fichiers modifies recemment
- MANIFESTE_SOURCES.csv : dates, tailles et empreintes SHA256
- FICHIERS_EXCLUS.csv : fichiers volontairement omis
- instantane-source\ : copie du code et des configurations non sensibles
"@
Write-Utf8File -Path (Join-Path $ReportPath 'ETAT_PROJET.txt') -Content $Report

$StateObject = [ordered]@{
    generatedAt = (Get-Date).ToString('o')
    projectPath = $ProjectPath
    packageName = [string]$Package.name
    packageVersion = [string]$Package.version
    firebaseProject = $FirebaseProject
    hostingPublic = $HostingPublic
    hostingExists = $HostingExists
    hostingIndexExists = $HostingIndexExists
    hostingFileCount = $HostingFileCount
    hostingSizeBytes = $HostingSize
    nodeVersion = $NodeVersion
    npmVersion = $NpmVersion
    firebaseCliVersion = $FirebaseVersion
    sourceFilesIncluded = $Manifest.Count
    filesExcluded = $ExcludedFiles.Count
    counts = [ordered]@{
        typescript = $TsCount
        angularComponents = $ComponentCount
        angularServices = $ServiceCount
        angularGuards = $GuardCount
        specs = $SpecCount
        html = $HtmlCount
        styles = $StyleCount
    }
    routes = @($Routes)
    npmScripts = @($Package.scripts.PSObject.Properties | ForEach-Object { [ordered]@{ name = $_.Name; value = [string]$_.Value } })
    testsRun = $false
    buildRun = $false
    deploymentRun = $false
}
Write-Utf8File -Path (Join-Path $ReportPath 'ETAT_PROJET.json') -Content ($StateObject | ConvertTo-Json -Depth 8)

$Readme = @"
COMMENT UTILISER CE RAPPORT
===========================

1. Conserve le fichier ZIP suivant :
   $ZipPath

2. Televerse ce ZIP dans la conversation lorsque tu veux que le developpement reparte de l etat reel installe.

3. Le ZIP ne contient pas node_modules, dist, .git, les sauvegardes, les fichiers .env, les comptes de service ni les cles privees.

4. Aucun test, build ou deploiement n a ete execute par ce script.
"@
Write-Utf8File -Path (Join-Path $ReportPath 'LIRE_MOI.txt') -Content $Readme

if (Test-Path -LiteralPath $ZipPath -PathType Leaf) {
    Remove-Item -LiteralPath $ZipPath -Force
}
Compress-Archive -Path (Join-Path $ReportPath '*') -DestinationPath $ZipPath -CompressionLevel Optimal -Force

$PointerPath = Join-Path $OutputRoot 'DERNIER_ETAT_DEV_QUEBEC.txt'
Write-Utf8File -Path $PointerPath -Content $ZipPath

Write-Host ''
Write-Host 'Etat du projet genere avec succes.' -ForegroundColor Green
Write-Host "Rapport : $ReportPath"
Write-Host "ZIP a transmettre : $ZipPath" -ForegroundColor Cyan
Write-Host 'Aucun test, build ou deploiement n a ete lance.'
