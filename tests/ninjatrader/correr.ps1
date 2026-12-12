# Compila o robô contra o NinjaTrader 8 instalado e corre as provas.
# Não abre o programa nem mexe na pasta dele.
$ErrorActionPreference = 'Stop'
$nt = 'C:\Program Files\NinjaTrader 8\bin'
$net = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319'
$raiz = (Resolve-Path "$PSScriptRoot\..\..").Path
$saida = Join-Path $env:TEMP 'kunanga-nt'
New-Item -ItemType Directory -Force $saida | Out-Null
& "$net\csc.exe" /nologo /codepage:65001 /warn:4 /nowarn:1701,1702 /platform:x64 "/out:$saida\provas.exe" "/lib:$nt,$net\WPF" `
  /r:NinjaTrader.Core.dll /r:NinjaTrader.Gui.dll /r:WindowsBase.dll /r:PresentationCore.dll /r:PresentationFramework.dll /r:System.Xaml.dll /r:System.Xml.Linq.dll `
  "$raiz\ninjatrader\KunangaTerminal.cs" "$raiz\tests\ninjatrader\Provas.cs"
if ($LASTEXITCODE) { exit 1 }
& "$saida\provas.exe"
exit $LASTEXITCODE
