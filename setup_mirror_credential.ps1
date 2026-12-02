# Interactive owner-only setup. Never call this from a scheduled task or paste a token into chat.
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$gitPath='C:\Program Files\Git\cmd\git.exe'
if(-not (Test-Path -LiteralPath $gitPath -PathType Leaf)){throw 'Git for Windows is required'}
[System.Windows.Forms.Application]::EnableVisualStyles()
$form=[System.Windows.Forms.Form]::new()
$form.Text='FDA mirror - lưu quyền GitHub trong Windows'
$form.Size=[System.Drawing.Size]::new(630,250)
$form.StartPosition='CenterScreen'
$label=[System.Windows.Forms.Label]::new()
$label.Text="Dán fine-grained token chỉ cấp Contents: Read and write cho kho`nfda-orange-book-public-mirror. Token được lưu trong Windows Credential Manager.`nKhông dán token vào chat, mã nguồn hoặc tệp trong thư mục dự án."
$label.Location=[System.Drawing.Point]::new(20,20)
$label.Size=[System.Drawing.Size]::new(580,70)
$inputBox=[System.Windows.Forms.TextBox]::new()
$inputBox.Location=[System.Drawing.Point]::new(20,100)
$inputBox.Width=570
$inputBox.UseSystemPasswordChar=$true
$save=[System.Windows.Forms.Button]::new()
$save.Text='Lưu vào Windows'
$save.Location=[System.Drawing.Point]::new(390,145)
$save.Size=[System.Drawing.Size]::new(150,32)
$save.DialogResult=[System.Windows.Forms.DialogResult]::OK
$cancel=[System.Windows.Forms.Button]::new()
$cancel.Text='Hủy'
$cancel.Location=[System.Drawing.Point]::new(270,145)
$cancel.DialogResult=[System.Windows.Forms.DialogResult]::Cancel
$form.Controls.AddRange(@($label,$inputBox,$save,$cancel))
$form.AcceptButton=$save
$form.CancelButton=$cancel
if($form.ShowDialog() -ne [System.Windows.Forms.DialogResult]::OK){$form.Dispose();throw 'Credential setup cancelled'}
$secret=$inputBox.Text.Trim()
$inputBox.Text=''
$form.Dispose()
if($secret -notmatch '^github_pat_[A-Za-z0-9_]+$'){throw 'Expected a fine-grained GitHub token; nothing stored'}
try {
    $start=[System.Diagnostics.ProcessStartInfo]::new()
    $start.FileName=$gitPath
    foreach($argument in @('-c','credential.helper=','-c','credential.helper=manager','-c','credential.useHttpPath=true','credential','approve')){$start.ArgumentList.Add($argument)}
    $start.UseShellExecute=$false
    $start.CreateNoWindow=$true
    $start.RedirectStandardInput=$true
    $start.RedirectStandardOutput=$true
    $start.RedirectStandardError=$true
    $start.Environment['GCM_CREDENTIAL_STORE']='wincredman'
    foreach($key in @($start.Environment.Keys)){if($key -match '^(GIT_TRACE|GCM_TRACE|GIT_CURL_VERBOSE)'){$start.Environment.Remove($key) | Out-Null}}
    $process=[System.Diagnostics.Process]::Start($start)
    $process.StandardInput.Write("protocol=https`nhost=github.com`npath=tienfd13156-creator/fda-orange-book-public-mirror.git`nusername=tienfd13156-creator`npassword=$secret`n`n")
    $process.StandardInput.Close()
    $process.WaitForExit()
    if($process.ExitCode -ne 0){throw 'Could not save credential; no token was logged'}
    Write-Output 'Credential saved in Windows; no secret file created. Test repository push next.'
} finally {$secret=$null}

