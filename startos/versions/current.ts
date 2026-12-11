import { VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '0.9.2:5',
  releaseNotes: {
    en_US: `Maintenance release with no user-visible changes.

**Updating from a version older than 0.9.2:4**

Stratum V2 now starts and reports what it is waiting for when Bitcoin is not installed, running or ready, then begins mining once it is. Bitcoin Network now offers Mainnet and Testnet4, which uses the separate Bitcoin (testnet4) service; a service set to Signet or Regtest now uses Mainnet. The reward address must belong to the selected network: if it does not, enter one in Configure to resume mining.`,
    es_ES: `Versión de mantenimiento sin cambios visibles para el usuario.

**Si actualiza desde una versión anterior a la 0.9.2:4**

Stratum V2 ahora se inicia e indica qué está esperando cuando Bitcoin no está instalado, en ejecución o listo, y empieza a minar en cuanto lo está. Red de Bitcoin ahora ofrece Mainnet y Testnet4, que usa el servicio aparte Bitcoin (testnet4); un servicio configurado en Signet o Regtest pasa a usar Mainnet. La dirección de recompensa debe pertenecer a la red seleccionada: si no es así, introduce una en Configurar para reanudar el minado.`,
    de_DE: `Wartungsversion ohne für Nutzer sichtbare Änderungen.

**Beim Update von einer Version vor 0.9.2:4**

Stratum V2 startet jetzt und zeigt an, worauf es wartet, wenn Bitcoin nicht installiert, gestartet oder bereit ist, und beginnt mit dem Mining, sobald es so weit ist. Bitcoin-Netzwerk bietet jetzt Mainnet und Testnet4, das den separaten Dienst Bitcoin (testnet4) nutzt; ein auf Signet oder Regtest eingestellter Dienst nutzt jetzt Mainnet. Die Belohnungsadresse muss zum gewählten Netzwerk gehören: Andernfalls gib unter Konfigurieren eine passende ein, um das Mining fortzusetzen.`,
    pl_PL: `Wydanie konserwacyjne bez zmian widocznych dla użytkownika.

**Aktualizacja z wersji starszej niż 0.9.2:4**

Stratum V2 uruchamia się teraz i pokazuje, na co czeka, gdy Bitcoin nie jest zainstalowany, uruchomiony ani gotowy, a zaczyna kopać, gdy tylko będzie. Sieć Bitcoin oferuje teraz Mainnet i Testnet4, który korzysta z osobnej usługi Bitcoin (testnet4); usługa ustawiona na Signet lub Regtest używa teraz Mainnet. Adres nagrody musi należeć do wybranej sieci: jeśli nie należy, wpisz właściwy w akcji Konfiguruj, aby wznowić kopanie.`,
    fr_FR: `Version de maintenance sans changement visible pour l’utilisateur.

**Mise à jour depuis une version antérieure à 0.9.2:4**

Stratum V2 démarre désormais et indique ce qu'il attend lorsque Bitcoin n'est pas installé, démarré ou prêt, puis commence à miner dès qu'il l'est. Réseau Bitcoin propose désormais Mainnet et Testnet4, qui utilise le service distinct Bitcoin (testnet4) ; un service réglé sur Signet ou Regtest utilise désormais Mainnet. L'adresse de récompense doit appartenir au réseau sélectionné : sinon, saisissez-en une dans Configurer pour reprendre le minage.`,
  },
  migrations: {},
})
