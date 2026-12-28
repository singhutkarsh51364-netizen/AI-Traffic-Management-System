# Put the app online for free

This guide uses the Free plan of [MonsterASP.NET](https://www.monsterasp.net/ASP.NET-Freehosting/).
It runs the C# API, the website and a SQL Server database, and it does not ask for a
credit card. The limits below were checked on 28 December 2026.

| Free plan | Limit |
|---|---|
| Website | 1, with 5 GB of storage and 256 MB of memory |
| Database | 1 SQL Server database, 1 GB |
| Address | `yourname.runasp.net` or `yourname.tryasp.net` |
| Sleep | Stops after 30 minutes without a visitor, so the next visit starts slowly |
| HTTPS | Free, but you must ask for it with a support ticket |
| Traffic | Limited, on slower shared servers in Europe |
| Backups | No automatic backups |
| Unused sites | Archived after 6 months without use |

The plan is meant for learning and personal projects, not for a business.
See the [full comparison](https://help.monsterasp.net/getting-started/first-steps/free-vs-premium).

## 1. Build the two files

Run this in PowerShell from the project folder:

```powershell
powershell -ExecutionPolicy Bypass -File .\deploy\publish.ps1
```

It makes `traffic-app.zip` and `traffic-database.sql` in `deploy\output`. The database
file contains the tables and the reported accident places. The files contain no passwords and nothing from your own database.

## 2. Create the account, the website and the database

1. [Create an account](https://help.monsterasp.net/getting-started/first-steps/create-account).
   It needs an email address and a mobile number. Turn off any VPN first.
2. [Create a FREE website](https://help.monsterasp.net/getting-started/first-steps/create-first-website).
   Keep **My own application**.
3. [Create a FREE database](https://help.monsterasp.net/databases/mssql/create-database).
   Choose **SQL Server 2025**.

## 3. Add the tables and the accident places

Open the database, choose **Import**, upload `traffic-database.sql` and start the import.
The log should show no errors. For an update, always import this file **before** you upload
the new app. It is safe to run again, and it deletes nothing.

## 4. Add the settings

Open the website, then **Scripting** and **Environment variables**. Add:

| Name | Value |
|---|---|
| `ConnectionStrings__DefaultConnection` | The **Local access** connection string of the database |
| `ASPNETCORE_ENVIRONMENT` | `Production` |
| `SeedLogins__Admin__Username` | An Admin name that is hard to guess, so not `admin` |
| `SeedLogins__Admin__Password` | A new, long password that you use nowhere else |

Do not put these values in a file, a chat or GitHub. Set the password before you upload the
app, because the first start creates the Admin login and later changes here do not alter it.
Everyone else can create an ordinary account on the site.

## 5. Upload the app

1. Open **Files** and upload `traffic-app.zip`.
2. Click **Unzip**, choose `/wwwroot`, and tick both options: overwrite existing files, and
   restart the application pool.
3. Open your address. **Plan a trip as a guest** should show the map.

## 6. Turn on HTTPS

[Open a support ticket](https://help.monsterasp.net/domains-https/https/lets-encrypt) and ask
for HTTPS for your address. When `https://` works, turn on **HTTPS Redirect**.

Log in and live GPS stay off until HTTPS works. This is on purpose, because without HTTPS
other people on the same network could read a password.

## 7. Protect the Admin login

Log in as the Admin, open **Security** and turn on the second login step. If you lose the
phone, run this under **Databases**, **Manage**, **Run T-SQL**. It turns the step off:

```sql
UPDATE Users SET TwoFactorKey = NULL WHERE Role = 'Admin'
```

Protect the MonsterASP.NET account itself too, with its own long password, because anyone who
opens the Control Panel controls the whole site.

## Before you share the link

- The accident places come from news reports and are not a complete list. The app says so.
- The app never says that a place is safe, because a missing record does not prove safety.
- Place search and routes use free public servers for light use only. Share the link with a
  small group, not with the whole public.
