// SPDX-License-Identifier: GPL-3.0-or-later
package main

import (
	"bufio"
	"embed"
	"fmt"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

//go:embed all:kit
var files embed.FS

func unpack(root string) error {
	return fs.WalkDir(files, "kit", func(p string, d fs.DirEntry, e error) error {
		if e != nil {
			return e
		}
		rel := strings.TrimPrefix(strings.TrimPrefix(p, "kit"), "/")
		dest := filepath.Join(root, filepath.FromSlash(rel))
		if d.IsDir() {
			return os.MkdirAll(dest, 0700)
		}
		b, e := files.ReadFile(p)
		if e != nil {
			return e
		}
		return os.WriteFile(dest, b, 0600)
	})
}
func extendPath() {
	paths := []string{filepath.Join(os.Getenv("ProgramFiles"), "Git", "cmd"), filepath.Join(os.Getenv("ProgramFiles"), "nodejs"), filepath.Join(os.Getenv("LOCALAPPDATA"), "Programs", "Git", "cmd"), filepath.Join(os.Getenv("APPDATA"), "npm")}
	old := os.Getenv("PATH")
	for _, p := range paths {
		if s, e := os.Stat(p); e == nil && s.IsDir() {
			old += string(os.PathListSeparator) + p
		}
	}
	os.Setenv("PATH", old)
}
func run(root, action string) error {
	node, e := exec.LookPath("node.exe")
	if e != nil {
		return fmt.Errorf("Node.js 22+ missing. Install from https://nodejs.org/ and reopen setup: %w", e)
	}
	c := exec.Command(node, filepath.Join(root, "scripts", "build.mjs"), action)
	c.Dir = root
	if action == "import-prebuilt" || action == "install-update" { hideCommand(c) }
	c.Stdin = os.Stdin
	c.Stdout = os.Stdout
	c.Stderr = os.Stderr
	return c.Run()
}
func main() {
	if len(os.Args) == 2 && os.Args[1] == "--update-on-exit" {
		if local := os.Getenv("LOCALAPPDATA"); local != "" {
            logDir := filepath.Join(local, "NexusCordBuild", "v7")
            if os.MkdirAll(logDir, 0700) == nil {
                if log, err := os.OpenFile(filepath.Join(logDir, "auto-update.log"), os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0600); err == nil {
                    defer log.Close(); os.Stdout = log; os.Stderr = log
                }
            }
        }
        fmt.Fprintln(os.Stdout, "Automatic NexusCord update started:", time.Now())
        if err := installUpdate(); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
		fmt.Fprintln(os.Stdout, "Automatic update completed:", time.Now())
		return
	}
	fmt.Println("============================================================\n  NEXUSCORD v8.8.13\n============================================================\n\n  1. Install / Update NexusCord\n  2. Repair NexusCord\n  3. Uninstall NexusCord\n  4. Exit")
	fmt.Print("\nChoose: ")
	var choice string
	fmt.Scanln(&choice)
	if choice == "4" {
		return
	}
	actions := map[string]string{"1": "update", "2": "install", "3": "uninstall"}
	action, ok := actions[choice]
	if !ok {
		fmt.Println("Invalid choice.")
		pause()
		return
	}
	local := os.Getenv("LOCALAPPDATA")
	if local == "" {
		fmt.Println("LOCALAPPDATA is missing.")
		pause()
		return
	}
	root := filepath.Join(local, "NexusCordBuild", "v7")
	if e := os.MkdirAll(root, 0700); e != nil {
		fmt.Println(e)
		pause()
		return
	}
	// Prevent concurrent builds/installations of this release. A stale lock requires manual removal after checking running processes.
	lock := filepath.Join(root, "setup.lock")
	f, e := os.OpenFile(lock, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if e != nil {
		fmt.Println("Could not acquire setup lock:", e, "\nClose other NexusCord installers. If none are running, remove:", lock)
		pause()
		return
	}
	fmt.Fprintln(f, os.Getpid())
	f.Close()
	extendPath()
	if _, embedded := files.ReadFile("kit/prebuilt-8.8.13/manifest.json"); embedded == nil && choice != "3" {
		if e = unpack(root); e == nil {
			e = run(root, "import-prebuilt")
			if e == nil {
				e = run(root, "install")
			}
		}
	} else if e = unpack(root); e == nil {
		e = run(root, action)
		if e == nil && choice == "1" {
			e = run(root, "install")
		}
	}
	if e != nil {
		fmt.Println("\nOperation failed:", e, "\nExisting verified builds are preserved unless their own files were corrupted. If repair fails, use option 1 to rebuild.")
	} else {
		fmt.Println("\nOperation finished. Read the result above.")
	}
	os.Remove(lock)
	pause()
}
func pause() { fmt.Print("Press Enter to close..."); bufio.NewReader(os.Stdin).ReadString('\n') }

func installUpdate() error {
	if _, err := files.ReadFile("kit/prebuilt-8.8.13/manifest.json"); err != nil {
		return fmt.Errorf("Automatic updates require an embedded publisher build: %w", err)
	}
	local := os.Getenv("LOCALAPPDATA")
	if local == "" {
		return fmt.Errorf("LOCALAPPDATA is missing")
	}
	root := filepath.Join(local, "NexusCordBuild", "v7")
	if err := os.MkdirAll(root, 0700); err != nil {
		return err
	}
	lock := filepath.Join(root, "setup.lock")
	f, err := os.OpenFile(lock, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	fmt.Fprintln(f, os.Getpid())
	f.Close()
	defer os.Remove(lock)
	extendPath()
	if err := unpack(root); err != nil {
		return err
	}
	if err := run(root, "import-prebuilt"); err != nil {
		return err
	}
	for i := 0; i < 60; i++ {
		cmd := exec.Command("tasklist.exe", "/FO", "CSV", "/NH")
		hideCommand(cmd)
		out, err := cmd.Output()
		if err != nil {
			return err
		}
		if !strings.Contains(strings.ToLower(string(out)), `"discord.exe"`) {
			return run(root, "install-update")
		}
		time.Sleep(time.Second)
	}
	return fmt.Errorf("Discord was reopened or remained running. Fully exit Discord and retry the update")
}
