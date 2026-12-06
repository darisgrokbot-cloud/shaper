# Releasing / การปล่อยเวอร์ชัน

## English

### One-time setup

1. Create an npm **Automation** (or granular publish) token that can publish `@stackcloud/shaper`.
2. Add it as the GitHub Actions repository secret **`NPM_TOKEN`**.
3. The release workflow uses `permissions.id-token: write` so `npm publish --provenance` can attach Trusted Publisher provenance.

### Publish a new version

1. Open a PR that bumps `version` in `package.json` / `package-lock.json` and adds a `CHANGELOG.md` section; merge when CI is green.
2. On the merge commit, create and push an annotated tag matching that version:

```bash
git tag -a v0.1.1 -m "v0.1.1" <merge-sha>
git push origin v0.1.1
```

3. Tags matching `v*.*.*` trigger `.github/workflows/release.yml`: `npm ci`, verify the tag equals `package.json` `version`, refuse if that version already exists on npm, then typecheck, test, `prepack`, and `npm publish --provenance --access public`.

You can also run the workflow manually via **Actions → Release → Run workflow** (`workflow_dispatch`); tag verification still applies when the run is started from a `v*.*.*` tag.

Do not run `npm publish` locally unless you need a manual override.

---

## ไทย

### ตั้งค่าครั้งแรก

1. สร้าง npm **Automation** token (หรือ granular publish token) ที่เผยแพร่ `@stackcloud/shaper` ได้
2. เพิ่มเป็น GitHub Actions secret ของรีโปชื่อ **`NPM_TOKEN`**
3. เวิร์กโฟลว์ตั้ง `id-token: write` เพื่อให้ `npm publish --provenance` แนบ provenance ได้

### ปล่อยเวอร์ชันใหม่

1. เปิด PR ที่อัปเดต `version` ใน `package.json` / `package-lock.json` และเพิ่มหัวข้อใน `CHANGELOG.md` แล้ว merge เมื่อ CI ผ่าน
2. ที่ commit ที่ merge แล้ว สร้างและ push แท็ก annotated ให้ตรงเวอร์ชัน:

```bash
git tag -a v0.1.1 -m "v0.1.1" <merge-sha>
git push origin v0.1.1
```

3. แท็ก `v*.*.*` จะรัน `.github/workflows/release.yml`: ติดตั้งแพ็กเกจ ตรวจว่าแท็กตรงกับ `package.json` ปฏิเสธถ้าเวอร์ชันมีบน npm แล้ว จากนั้น typecheck, test, `prepack`, แล้ว `npm publish --provenance --access public`

สามารถรันด้วยมือผ่าน **Actions → Release → Run workflow** ได้เช่นกัน

อย่า `npm publish` จากเครื่องตัวเอง เว้นแต่จำเป็นต้อง override ด้วยมือ
