$ErrorActionPreference = 'Stop'

if (-not $env:JAVA_HOME) {
    $java = Get-Command java -ErrorAction SilentlyContinue
    if (-not $java) {
        Write-Host 'No se encontro Java. Instala JDK 21 o define JAVA_HOME antes de ejecutar este script.' -ForegroundColor Red
        exit 1
    }
    Write-Host 'Usando el Java disponible en el PATH. Si falla la version, define JAVA_HOME con un JDK 21.' -ForegroundColor Yellow
} else {
    $env:Path = "$env:JAVA_HOME\bin;$env:Path"
}

if (-not $env:DB_PASSWORD) {
    $securePassword = Read-Host 'Ingresa la contrasena local de MySQL para idat_app' -AsSecureString
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
    try {
        $env:DB_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringAuto($pointer)
    } finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    }
}

if (-not $env:JWT_SECRET) {
    $env:JWT_SECRET = ([guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N'))
}

Set-Location $PSScriptRoot
.\mvnw.cmd spring-boot:run
