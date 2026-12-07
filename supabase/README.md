# Configurar Supabase para El Bosc

La app ya no decide quién entra ni quién es profesora: lo decide Supabase. Hay que hacer estos pasos **una vez** en el panel de Supabase (proyecto `cuigobpxeyzigialyiwc`, región Frankfurt) antes de publicar la nueva versión.

## 1. Crear las tablas y las reglas

1. Abre **SQL Editor → New query**.
2. Pega el contenido de `migrations/001_acces_i_rols.sql` y pulsa **Run**.
3. Repite, en orden, con el resto: `002_practiques_i_privacitat.sql`, `003_cataleg.sql`, `004_xat.sql` … `013_codi_acces.sql` (y los que se añadan después).

> En el proyecto `cuigobpxeyzigialyiwc` ya están aplicadas del 001 al 013, y la función `push` (notificaciones) está desplegada.

Se pueden volver a ejecutar sin romper nada si alguno falla a medias.

## 2. Profesoras

Cèlia (`iogacelia@elboscsalut.cat`) ya está invitada como profesora (migración 012): la primera vez que entre en la app tendrá la zona de profesora, sin hacer nada más.

Para invitar a otra profesora, en **SQL Editor**:

```sql
insert into private.teacher_invites (email, name) values ('correo@ejemplo.com', 'Nombre');
```

Si ya había entrado antes como alumna:

```sql
update public.profiles set role = 'teacher' where email = 'correo@ejemplo.com';
```

## Código de acceso por WhatsApp (función `acces`)

Mientras el correo no tenga plantilla propia (Resend), solo lleva un enlace, que abre la sesión en el aparato donde se lee el correo. Para entrar desde el móvil: **Alumnas y acceso → Código de acceso**, se envía por WhatsApp y la alumna toca **Ya tengo un código** en la app. Si se vuelve a desplegar: `supabase functions deploy acces --no-verify-jwt`.

## 3. Añadir alumnas

Desde la app: **Ajustes → Alumnas y acceso → Añadir alumna**. Solo los correos de esa lista pueden entrar. "Poner en pausa" corta el acceso al momento, desde cualquier dispositivo.

## 4. Direcciones permitidas (hecho)

Ya configurado en el proyecto: Site URL `https://joekss.github.io/yoga-el-bosc/`, redirecciones a esa dirección y a `localhost:5000` / `localhost:5001`, y código de acceso de 6 cifras.

## 5. Correo con código y sin límite de 2 por hora (pendiente: Resend)

En el plan gratuito, Supabase no deja cambiar la plantilla del correo con su servicio por defecto, y solo envía 2 correos por hora. Sin plantilla propia, el correo solo lleva el enlace: en iPhone se abre en Safari y no en la app instalada.

Cuando tengáis el dominio a mano:

1. **resend.com** → crear cuenta → **Domains → Add Domain** → copiar los registros DNS en el proveedor del dominio hasta que salga **Verified**.
2. **Settings → Integrations → Supabase → Connect** → proyecto `joelreintegra@gmail.com's Project`, remitente `hola@<dominio>`, nombre `El Bosc`.
3. Aplicar la plantilla (`supabase/email/acces.html`) y subir el límite a 60 correos/hora:

```bash
SUPABASE_ACCESS_TOKEN=<token> bash scripts/configurar-correu.sh
```

El token se crea en supabase.com → Account → Access Tokens (con permiso de escritura de *Project Admin*). Bórralo al terminar.

## Probar en local sin Supabase

```bash
npm start
```

```bash
npm test
```

Las pruebas (`tests/smoke.spec.js`) usan un Supabase simulado (`tests/fake-supabase.js`), así que no tocan los datos reales.

## Antes de publicar: rellenar la política de privacidad

`privacitat.html` tiene campos marcados en amarillo que hay que completar: el correo de contacto (el nombre y la región ya están).

## Notificaciones push (ya configurado)

- La función `supabase/functions/push` envía los avisos. Solo acepta llamadas de la propia base de datos (cabecera secreta guardada en `private.push_config`).
- Las claves VAPID se generaron dentro del servidor la primera vez (`private.push_config`); no están en el código.
- Un mensaje nuevo del chat avisa a la otra persona (trigger `messages_push`) y cada 15 minutos se envían los recordatorios diarios (tarea `elbosc-recordatoris` de pg_cron).
- Si se vuelve a desplegar la función: `supabase functions deploy push --no-verify-jwt`.
