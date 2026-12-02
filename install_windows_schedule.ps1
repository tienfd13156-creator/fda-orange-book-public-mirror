# Run only after the owner approves this persistent monthly Windows task.
[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$taskName='FDA-OrangeBook-PublicDownload'
if(Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue){throw 'Task already exists; inspect it instead of overwriting'}
if((Get-TimeZone).Id -ne 'SE Asia Standard Time'){throw 'Expected Vietnam local time; review the schedule before registration'}
$taskRoot=Split-Path -Parent $PSScriptRoot
$downloadScript=Join-Path $PSScriptRoot 'download_fda_windows.ps1'
$taskOutput=Join-Path $taskRoot 'public_mirror'
$interpreter=(Get-Command pwsh -ErrorAction Stop).Source
$identity=[System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$taskArguments='-NoLogo -NoProfile -NonInteractive -File "'+$downloadScript+'" -OutputDirectory "'+$taskOutput+'"'
$escape={param($value) [System.Security.SecurityElement]::Escape($value)}
$xml=@"
<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo><Description>Download and validate only public FDA Orange Book ZIP. Monthly day 15 at 04:30 Vietnam time. No Google import or private data upload.</Description></RegistrationInfo>
  <Triggers><CalendarTrigger><StartBoundary>2026-12-15T04:30:00</StartBoundary><Enabled>true</Enabled><ScheduleByMonth><DaysOfMonth><Day>15</Day></DaysOfMonth><Months><January/><February/><March/><April/><May/><June/><July/><August/><September/><October/><November/><December/></Months></ScheduleByMonth></CalendarTrigger></Triggers>
  <Principals><Principal id="Owner"><UserId>$(& $escape $identity)</UserId><LogonType>InteractiveToken</LogonType><RunLevel>LeastPrivilege</RunLevel></Principal></Principals>
  <Settings><MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy><DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries><StopIfGoingOnBatteries>false</StopIfGoingOnBatteries><AllowHardTerminate>true</AllowHardTerminate><StartWhenAvailable>true</StartWhenAvailable><RunOnlyIfNetworkAvailable>true</RunOnlyIfNetworkAvailable><AllowStartOnDemand>true</AllowStartOnDemand><Enabled>true</Enabled><Hidden>false</Hidden><WakeToRun>false</WakeToRun><ExecutionTimeLimit>PT5M</ExecutionTimeLimit><Priority>7</Priority></Settings>
  <Actions Context="Owner"><Exec><Command>$(& $escape $interpreter)</Command><Arguments>$(& $escape $taskArguments)</Arguments><WorkingDirectory>$(& $escape $taskRoot)</WorkingDirectory></Exec></Actions>
</Task>
"@
Register-ScheduledTask -TaskName $taskName -Xml $xml | Select-Object TaskName,State
Get-ScheduledTaskInfo -TaskName $taskName | Select-Object NextRunTime,LastTaskResult

