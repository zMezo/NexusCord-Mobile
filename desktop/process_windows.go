// SPDX-License-Identifier: GPL-3.0-or-later
package main

import (
    "os/exec"
    "syscall"
)

// CREATE_NO_WINDOW prevents background console flashes.
func hideCommand(cmd *exec.Cmd) {
    cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
}
