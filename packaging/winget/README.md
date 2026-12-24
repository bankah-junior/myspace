# winget

The manifests that list MySpace in the Windows Package Manager, so people can install it with:

```powershell
winget install BankahJunior.MySpace
```

`manifests/` mirrors the layout of [microsoft/winget-pkgs](https://github.com/microsoft/winget-pkgs), where the listing lives. A version is published by a pull request there that adds its folder (for example `manifests/b/BankahJunior/MySpace/0.1.0/`). Microsoft's checks install it in a sandbox, then a moderator merges it; it shows up in `winget search` a few hours later.

## A new version

1. Copy the last version's folder and rename it to the new version.
2. In all three files, change `PackageVersion`. In the installer file, change `ReleaseDate`, the version in `InstallerUrl`, and `InstallerSha256`. In the locale file, change `ReleaseNotesUrl`.
3. Get the checksum from GitHub without downloading anything:

   ```powershell
   gh api repos/bankah-junior/myspace/releases/tags/v0.2.0 -q '.assets[] | select(.name|test("setup-x64.exe$")) | .digest'
   ```

4. Check the files, then open the pull request to microsoft/winget-pkgs:

   ```powershell
   winget validate --manifest packaging\winget\manifests\b\BankahJunior\MySpace\0.2.0
   ```

Microsoft's [wingetcreate](https://github.com/microsoft/winget-create) can do steps 1 to 4 in one command (`wingetcreate update BankahJunior.MySpace --version 0.2.0 --urls <installer URL> --submit`).
