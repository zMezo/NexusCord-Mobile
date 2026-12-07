package main

import (
	"archive/zip"
	"bytes"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

func fixture(t *testing.T) ([]byte, release) {
	t.Helper()
	k, e := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if e != nil {
		t.Fatal(e)
	}
	der, _ := x509.MarshalPKIXPublicKey(&k.PublicKey)
	trustedKey = base64.StdEncoding.EncodeToString(der)
	h := sha256.Sum256([]byte("test"))
	r := release{1, "web-full", "8.8.1", "nexuscord-web-full-8.8.1.zip", 4, hex.EncodeToString(h[:])}
	p, _ := json.Marshal(r)
	hash := sha256.Sum256(p)
	sig, _ := ecdsa.SignASN1(rand.Reader, k, hash[:])
	b, _ := json.Marshal(envelope{base64.StdEncoding.EncodeToString(p), base64.StdEncoding.EncodeToString(sig)})
	return b, r
}
func TestSignature(t *testing.T) {
	b, r := fixture(t)
	got, e := verify(b)
	if e != nil || got != r {
		t.Fatal(got, e)
	}
}
func TestTamperedManifest(t *testing.T) {
	b, _ := fixture(t)
	var e envelope
	json.Unmarshal(b, &e)
	p, _ := base64.StdEncoding.DecodeString(e.Payload)
	p = bytes.ReplaceAll(p, []byte("8.8.1"), []byte("8.8.2"))
	e.Payload = base64.StdEncoding.EncodeToString(p)
	b, _ = json.Marshal(e)
	if _, err := verify(b); err == nil {
		t.Fatal("accepted tampered manifest")
	}
}
func TestChecksum(t *testing.T) {
	_, r := fixture(t)
	if checkBytes(r, []byte("test")) != nil || checkBytes(r, []byte("evil")) == nil {
		t.Fatal("checksum failed")
	}
}
func TestVersion(t *testing.T) {
	if compare("8.10.0", "8.9.9") != 1 || compare("8.8.1", "8.8.1") != 0 || compare("8.8.0", "8.8.1") != -1 {
		t.Fatal("version compare")
	}
}
func makeZip(t *testing.T, files map[string]string) []byte {
	t.Helper()
	var b bytes.Buffer
	z := zip.NewWriter(&b)
	for k, v := range files {
		w, e := z.Create(k)
		if e != nil {
			t.Fatal(e)
		}
		w.Write([]byte(v))
	}
	z.Close()
	return b.Bytes()
}

const goodManifest = `{"name":"NexusCord Web","version":"8.8.1","manifest_version":3}`

func TestUnpack(t *testing.T) {
	p := t.TempDir()
	b := makeZip(t, map[string]string{"manifest.json": goodManifest, "icons/test.png": "abc"})
	if e := unpack(b, p, "8.8.1"); e != nil {
		t.Fatal(e)
	}
	if data, e := os.ReadFile(filepath.Join(p, "icons", "test.png")); e != nil || string(data) != "abc" {
		t.Fatal(e)
	}
}
func TestUnsafeZip(t *testing.T) {
	for _, name := range []string{"../evil", "C:/evil", "icons/CON.txt", "icons/a\\b", "icons/a.", "/absolute"} {
		b := makeZip(t, map[string]string{"manifest.json": goodManifest, name: "bad"})
		if unpack(b, t.TempDir(), "8.8.1") == nil {
			t.Fatal("accepted", name)
		}
	}
}
func TestWrongVersion(t *testing.T) {
	b := makeZip(t, map[string]string{"manifest.json": goodManifest})
	if unpack(b, t.TempDir(), "8.8.2") == nil {
		t.Fatal("accepted wrong version")
	}
}

func TestRejectLiteManifest(t *testing.T) {
	b := makeZip(t, map[string]string{"manifest.json": `{"name":"NexusCord Web Lite","version":"8.8.2","manifest_version":3}`})
	if unpack(b, t.TempDir(), "8.8.2") == nil {
		t.Fatal("accepted Lite extension in Full channel")
	}
}
