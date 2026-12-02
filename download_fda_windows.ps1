# Downloads PUBLIC FDA data only. Does not write to Google, GitHub or any application data.
[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$OutputDirectory)
$ErrorActionPreference='Stop'
$nodeCommand=Get-Command node -ErrorAction Stop
$validator=Join-Path $PSScriptRoot 'validate_fda.cjs'
if(-not (Test-Path -LiteralPath $validator -PathType Leaf)){throw 'FDA validator is missing'}
$taskOutput=[System.IO.Path]::GetFullPath($OutputDirectory)
[System.IO.Directory]::CreateDirectory($taskOutput) | Out-Null
$incoming=Join-Path $taskOutput ('incoming-'+[guid]::NewGuid().ToString('N')+'.zip')
try {
    $response=Invoke-WebRequest -Uri 'https://www.fda.gov/media/76860/download?attachment=' -OutFile $incoming -PassThru -TimeoutSec 45 -UseBasicParsing
    if([int]$response.StatusCode -ne 200){throw 'Official FDA download did not return HTTP 200'}
    & $nodeCommand.Source $validator $incoming $taskOutput
    if($LASTEXITCODE -ne 0){throw 'FDA validation failed; latest.json was retained'}
} finally {
    # Only removes this run's uniquely named temporary input inside the explicit output directory.
    if(Test-Path -LiteralPath $incoming -PathType Leaf){Remove-Item -LiteralPath $incoming}
}

