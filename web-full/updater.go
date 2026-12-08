// SPDX-License-Identifier: GPL-3.0-or-later
package main

import (
	"archive/zip"
	"bufio"
	"bytes"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"
)

var trustedKey string // injected at build time; never fetched from the network
const base = "https://raw.githubusercontent.com/zMezo/NexusCord-Mobile/main/web-full-release/"
const maxZip = 16 * 1024 * 1024

var verRE = regexp.MustCompile(`^[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}$`)
var partRE = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9._-]*$`)
var hashRE = regexp.MustCompile(`^[a-f0-9]{64}$`)

type release struct {
	Schema   int    `json:"schema"`
	Platform string `json:"platform"`
	Version  string `json:"version"`
	File     string `json:"file"`
	Size     int64  `json:"size"`
	SHA      string `json:"sha256"`
}
type envelope struct {
	Payload   string `json:"payload"`
	Signature string `json:"signature"`
}
type manifest struct {
	Name    string `json:"name"`
	Version string `json:"version"`
	MV      int    `json:"manifest_version"`
}

func compare(a, b string) int {
	aa, bb := strings.Split(a, "."), strings.Split(b, ".")
	for i := 0; i < 3; i++ {
		x, _ := strconv.Atoi(aa[i])
		y, _ := strconv.Atoi(bb[i])
		if x < y {
			return -1
		}
		if x > y {
			return 1
		}
	}
	return 0
}
func verify(data []byte) (release, error) {
	var r release
	var e envelope
	if err := json.Unmarshal(data, &e); err != nil {
		return r, err
	}
	p, err := base64.StdEncoding.DecodeString(e.Payload)
	if err != nil {
		return r, err
	}
	s, err := base64.StdEncoding.DecodeString(e.Signature)
	if err != nil {
		return r, err
	}
	k, err := base64.StdEncoding.DecodeString(trustedKey)
	if err != nil {
		return r, err
	}
	pub, err := x509.ParsePKIXPublicKey(k)
	if err != nil {
		return r, errors.New("Missing or invalid pinned publisher key")
	}
	ec, ok := pub.(*ecdsa.PublicKey)
	h := sha256.Sum256(p)
	if !ok || ec.Curve != elliptic.P256() || !ecdsa.VerifyASN1(ec, h[:], s) {
		return r, errors.New("Publisher signature invalid")
	}
	if err = json.Unmarshal(p, &r); err != nil {
		return r, err
	}
	if r.Schema != 1 || r.Platform != "web-full" || !verRE.MatchString(r.Version) || r.File != "nexuscord-web-full-"+r.Version+".zip" || r.Size < 1 || r.Size > maxZip || !hashRE.MatchString(r.SHA) {
		return r, errors.New("Invalid signed release metadata")
	}
	return r, nil
}
func fetch(name string, limit int64) ([]byte, error) {
	c := http.Client{Timeout: 90 * time.Second, CheckRedirect: func(req *http.Request, via []*http.Request) error { return http.ErrUseLastResponse }}
	res, err := c.Get(base + name)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return nil, fmt.Errorf("GitHub HTTP %d", res.StatusCode)
	}
	data, err := io.ReadAll(io.LimitReader(res.Body, limit+1))
	if err == nil && int64(len(data)) > limit {
		err = errors.New("Download too large")
	}
	return data, err
}
func checkBytes(r release, data []byte) error {
	h := sha256.Sum256(data)
	if int64(len(data)) != r.Size || hex.EncodeToString(h[:]) != r.SHA {
		return errors.New("Package checksum mismatch")
	}
	return nil
}
func safePart(s string) bool {
	if !partRE.MatchString(s) || strings.HasSuffix(s, ".") {
		return false
	}
	n := strings.ToUpper(strings.Split(s, ".")[0])
	if n == "CON" || n == "PRN" || n == "AUX" || n == "NUL" || (len(n) == 4 && (strings.HasPrefix(n, "COM") || strings.HasPrefix(n, "LPT")) && n[3] >= '0' && n[3] <= '9') {
		return false
	}
	return true
}
func unpack(data []byte, dest, version string) error {
	z, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return err
	}
	if len(z.File) > 1000 {
		return errors.New("Too many files")
	}
	seen := map[string]bool{}
	var total uint64
	for _, f := range z.File {
		if !f.Mode().IsRegular() || strings.Contains(f.Name, "\\") {
			return errors.New("Invalid archive entry")
		}
		for _, p := range strings.Split(f.Name, "/") {
			if !safePart(p) {
				return errors.New("Unsafe archive path")
			}
		}
		key := strings.ToLower(f.Name)
		if seen[key] {
			return errors.New("Duplicate archive entry")
		}
		seen[key] = true
		if f.UncompressedSize64 > 64*1024*1024-total {
			return errors.New("Expanded package too large")
		}
		total += f.UncompressedSize64
		target := filepath.Join(dest, filepath.FromSlash(f.Name))
		if err = os.MkdirAll(filepath.Dir(target), 0700); err != nil {
			return err
		}
		in, err := f.Open()
		if err != nil {
			return err
		}
		out, err := os.OpenFile(target, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
		if err != nil {
			in.Close()
			return err
		}
		n, copyErr := io.Copy(out, io.LimitReader(in, int64(f.UncompressedSize64)+1))
		in.Close()
		closeErr := out.Close()
		if copyErr != nil {
			return copyErr
		}
		if closeErr != nil {
			return closeErr
		}
		if n != int64(f.UncompressedSize64) {
			return errors.New("Invalid expanded size")
		}
	}
	m, err := readManifest(dest)
	if err != nil {
		return err
	}
	if m.Version != version {
		return errors.New("Manifest version mismatch")
	}
	return nil
}
func readManifest(dir string) (manifest, error) {
	var m manifest
	b, err := os.ReadFile(filepath.Join(dir, "manifest.json"))
	if err != nil {
		return m, err
	}
	if err = json.Unmarshal(b, &m); err != nil {
		return m, err
	}
	if m.Name != "NexusCord Web" || m.MV != 3 || !verRE.MatchString(m.Version) {
		return m, errors.New("Not a NexusCord Web extension")
	}
	return m, nil
}
func copySelf(dest string) error {
	self, err := os.Executable()
	if err != nil {
		return err
	}
	if strings.EqualFold(filepath.Clean(self), filepath.Clean(dest)) {
		return nil
	}
	data, err := os.ReadFile(self)
	if err != nil {
		return err
	}
	return os.WriteFile(dest, data, 0700)
}
func startup(root string, enable bool) error {
	app := os.Getenv("APPDATA")
	if app == "" {
		return errors.New("APPDATA missing")
	}
	dir := filepath.Join(app, "Microsoft", "Windows", "Start Menu", "Programs", "Startup")
	p := filepath.Join(dir, "NexusCord-Web-Full-Updates.cmd")
	if !enable {
		err := os.Remove(p)
		if os.IsNotExist(err) {
			return nil
		}
		return err
	}
	exe := filepath.Join(root, "NexusCord-Web-Full-Updater.exe")
	if strings.ContainsAny(exe, "%\r\n\"") {
		return errors.New("Unsupported path for startup command")
	}
	if err := copySelf(exe); err != nil {
		return err
	}
	if err := os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	return os.WriteFile(p, []byte("@echo off\r\n\""+exe+"\" --auto\r\n"), 0600)
}
func update(root string, auto bool) error {
	dest := filepath.Join(root, "Extension")
	lock := filepath.Join(root, "update.lock")
	if err := os.Mkdir(lock, 0700); err != nil {
		return fmt.Errorf("Another update may be running: %w", err)
	}
	defer os.Remove(lock)
	backup := filepath.Join(root, "Extension.previous")
	if _, err := os.Stat(backup); err == nil {
		if _, err := os.Stat(dest); os.IsNotExist(err) {
			if err = os.Rename(backup, dest); err != nil {
				return err
			}
		} else {
			return errors.New("A previous backup remains; inspect Extension.previous before retrying")
		}
	}
	old, err := readManifest(dest)
	if err != nil {
		if _, statErr := os.Lstat(dest); !os.IsNotExist(statErr) {
			return fmt.Errorf("Existing extension invalid; not overwritten: %w", err)
		}
		if auto {
			return errors.New("Install the extension manually first")
		}
	}
	data, err := fetch("web-update.json", 64*1024)
	if err != nil {
		return err
	}
	r, err := verify(data)
	if err != nil {
		return err
	}
	if old.Version != "" && compare(r.Version, old.Version) <= 0 {
		fmt.Println("Already up to date:", old.Version)
		return nil
	}
	data, err = fetch(r.File, r.Size)
	if err != nil {
		return err
	}
	if err = checkBytes(r, data); err != nil {
		return err
	}
	stage, err := os.MkdirTemp(root, "stage-")
	if err != nil {
		return err
	}
	defer os.RemoveAll(stage)
	if err = unpack(data, stage, r.Version); err != nil {
		return err
	}
	if old.Version != "" {
		if err = os.Rename(dest, backup); err != nil {
			return fmt.Errorf("Close the browser and retry: %w", err)
		}
	}
	if err = os.Rename(stage, dest); err != nil {
		if old.Version != "" {
			if restore := os.Rename(backup, dest); restore != nil {
				return fmt.Errorf("Install failed; recover Extension.previous: %v / %v", err, restore)
			}
		}
		return err
	}
	if old.Version != "" {
		if err = os.RemoveAll(backup); err != nil {
			fmt.Println("Old backup could not be removed:", err)
		}
	}
	fmt.Println("Installed NexusCord Web", r.Version)
	fmt.Println("Folder:", dest)
	fmt.Println("Reload the extension in chrome://extensions (or edge://extensions), then refresh Discord.")
	return nil
}
func main() {
	local := os.Getenv("LOCALAPPDATA")
	if local == "" {
		fmt.Println("LOCALAPPDATA missing")
		return
	}
	root := filepath.Join(local, "NexusCord-Web-Full")
	optOut := filepath.Join(root, "disable-sign-in-updates")
	if err := os.MkdirAll(root, 0700); err != nil {
		fmt.Println(err)
		return
	}
	if len(os.Args) == 2 && os.Args[1] == "--auto" {
		if _, err := os.Stat(optOut); !os.IsNotExist(err) {
			return
		}
		if err := update(root, true); err != nil {
			fmt.Println("Update skipped:", err)
		}
		return
	}
	reader := bufio.NewReader(os.Stdin)
	for {
		fmt.Println("\nNexusCord Web Updater\n1. Install / Check for updates\n2. Enable update checks at Windows sign-in\n3. Disable sign-in checks\n4. Open extension folder\n5. Exit")
		fmt.Print("Choose: ")
		s, err := reader.ReadString('\n')
		if err != nil {
			return
		}
		var e error
		switch strings.TrimSpace(s) {
		case "1":
			e = update(root, false)
			if e == nil {
				if _, e = os.Stat(optOut); os.IsNotExist(e) {
					e = startup(root, true)
					if e == nil {
						fmt.Println("Automatic updates enabled at Windows sign-in.")
					}
				}
			}
		case "2":
			if _, e = readManifest(filepath.Join(root, "Extension")); e == nil {
				e = startup(root, true)
			}
			if e == nil {
				if err := os.Remove(optOut); err != nil && !os.IsNotExist(err) {
					e = err
				}
			}
			if e == nil {
				fmt.Println("Sign-in checks enabled. Browser reload may still be needed.")
			}
		case "3":
			e = os.WriteFile(optOut, nil, 0600)
			if e == nil {
				e = startup(root, false)
			}
			if e == nil {
				fmt.Println("Sign-in checks disabled.")
			}
		case "4":
			e = exec.Command("explorer.exe", filepath.Join(root, "Extension")).Start()
		case "5":
			return
		default:
			fmt.Println("Choose 1-5.")
		}
		if e != nil {
			fmt.Println("Error:", e)
		}
	}
}
