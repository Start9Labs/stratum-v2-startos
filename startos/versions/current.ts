import { FileHelper, IMPOSSIBLE, VersionInfo, z } from '@start9labs/start-sdk'
import { jdcToml } from '../fileModels/jdcToml'
import { leaveMalformedToml } from '../utils'

const rawJdc = FileHelper.toml(jdcToml.path, z.looseObject({}))

export const current = VersionInfo.of({
  version: '0.10.0:0',
  releaseNotes: {
    en_US: `Updated Stratum V2 to 0.10.0.

**Before updating**

- If you mine through DMND, turn on Aggregate Channels in Configure. With it off, this release cannot keep miners connected to DMND.
- A username can now contain only printable ASCII characters. If yours has others, such as accented letters, a task asks you to enter a new one.

**What's new**

- When your preferred pool comes back after an outage, mining returns to it on its own. This also ends the solo fallback in Job Declaration with Pool.
- The Monitoring API stays available while mining is interrupted, and \`/api/v1/state\` says why. Other responses changed format, so check any tool that reads them.
- Pools that close idle connections no longer drop the service while no miner is connected.

[Full release notes](https://github.com/stratum-mining/sv2-apps/releases/tag/v0.10.0)`,
    es_ES: `Stratum V2 actualizado a 0.10.0.

**Antes de actualizar**

- Si minas a través de DMND, activa Agregar canales en Configurar. Si está desactivado, esta versión no puede mantener los mineros conectados a DMND.
- El nombre de usuario ahora solo puede contener caracteres ASCII imprimibles. Si el tuyo tiene otros, como letras acentuadas, una tarea te pedirá uno nuevo.

**Novedades**

- Cuando tu pool preferido vuelve tras una caída, el minado regresa a él por sí solo. Esto también pone fin al minado en solitario de respaldo en Declaración de Trabajo con Pool.
- La API de monitoreo sigue disponible mientras el minado está interrumpido, y \`/api/v1/state\` indica el motivo. Otras respuestas cambiaron de formato, así que revisa las herramientas que las lean.
- Los pools que cierran conexiones inactivas ya no desconectan el servicio mientras no hay ningún minero conectado.

[Notas de la versión completas](https://github.com/stratum-mining/sv2-apps/releases/tag/v0.10.0)`,
    de_DE: `Stratum V2 auf 0.10.0 aktualisiert.

**Vor dem Update**

- Wenn du über DMND minst, aktiviere „Kanäle bündeln“ unter Konfigurieren. Ist es ausgeschaltet, kann diese Version Miner nicht mit DMND verbunden halten.
- Ein Benutzername darf jetzt nur noch druckbare ASCII-Zeichen enthalten. Enthält deiner andere, etwa Umlaute, fordert dich eine Aufgabe auf, einen neuen einzugeben.

**Neu**

- Ist dein bevorzugter Pool nach einem Ausfall wieder erreichbar, kehrt das Mining von selbst zu ihm zurück. Das beendet auch das ersatzweise Solo-Mining bei Job Declaration mit Pool.
- Die Monitoring-API bleibt verfügbar, während das Mining unterbrochen ist, und \`/api/v1/state\` nennt den Grund. Andere Antworten haben ein neues Format; prüfe Werkzeuge, die sie auslesen.
- Pools, die ungenutzte Verbindungen schließen, trennen den Dienst nicht mehr, während kein Miner verbunden ist.

[Vollständige Versionshinweise](https://github.com/stratum-mining/sv2-apps/releases/tag/v0.10.0)`,
    pl_PL: `Zaktualizowano Stratum V2 do 0.10.0.

**Przed aktualizacją**

- Jeśli kopiesz przez DMND, włącz opcję „Agreguj kanały” w akcji Konfiguruj. Gdy jest wyłączona, ta wersja nie utrzymuje połączenia koparek z DMND.
- Nazwa użytkownika może teraz zawierać tylko drukowalne znaki ASCII. Jeśli Twoja zawiera inne, na przykład polskie litery, zadanie poprosi o podanie nowej.

**Nowości**

- Gdy preferowana pula wróci po awarii, kopanie samo do niej powraca. Kończy to również zastępcze kopanie solo w trybie Deklaracja Zadań z Pulą.
- API monitorowania pozostaje dostępne, gdy kopanie jest przerwane, a \`/api/v1/state\` podaje przyczynę. Format innych odpowiedzi się zmienił, więc sprawdź narzędzia, które je odczytują.
- Pule zamykające bezczynne połączenia nie rozłączają już usługi, gdy żadna koparka nie jest podłączona.

[Pełne informacje o wydaniu](https://github.com/stratum-mining/sv2-apps/releases/tag/v0.10.0)`,
    fr_FR: `Stratum V2 mis à jour vers 0.10.0.

**Avant la mise à jour**

- Si vous minez via DMND, activez Agréger les canaux dans Configurer. Sans cela, cette version ne peut pas maintenir les mineurs connectés à DMND.
- Un nom d'utilisateur ne peut plus contenir que des caractères ASCII imprimables. Si le vôtre en contient d'autres, comme des lettres accentuées, une tâche vous en demande un nouveau.

**Nouveautés**

- Lorsque votre pool préféré revient après une panne, le minage y retourne de lui-même. Cela met aussi fin au minage solo de repli en Déclaration de Travaux avec Pool.
- L'API de supervision reste disponible pendant une interruption du minage, et \`/api/v1/state\` en donne la raison. Le format d'autres réponses a changé : vérifiez les outils qui les lisent.
- Les pools qui ferment les connexions inactives ne déconnectent plus le service lorsqu'aucun mineur n'est connecté.

[Notes de version complètes](https://github.com/stratum-mining/sv2-apps/releases/tag/v0.10.0)`,
  },
  migrations: {
    // The JD Client refuses to start while either key is present.
    up: async ({ effects }) => {
      await rawJdc
        .update(effects, (config) => {
          if (!config) return null
          const { cert_validity_sec, authority_secret_key, ...rest } = config
          return rest
        })
        .catch(leaveMalformedToml)
    },
    down: IMPOSSIBLE,
  },
})
