# -*- mode: python ; coding: utf-8 -*-
import os

block_cipher = None

a = Analysis(
    ['main.py'],
    pathex=[os.path.abspath('.')],
    binaries=[],
    datas=[],
    hiddenimports=[],
    hookspath=['pyi_hooks'],
    hooksconfig={},
    runtime_hooks=[],
    # 只排重型第三方库和坏掉的 pywin32；标准库和 setuptools 绝不能排，
    # PyInstaller 的运行时 hook 依赖它们，排掉 exe 一启动就崩。
    excludes=[
        'matplotlib', 'scipy', 'pandas', 'numpy.f2py',
        'PyQt5', 'PyQt6', 'PySide2', 'PySide6', 'IPython', 'notebook',
        'tkinter', 'test', 'unittest',
        'pythoncom', 'pywintypes', 'win32com', 'win32api', 'win32con',
    ],
    win_no_prefer_redirects=False,
    win_private_assemblies=False,
    cipher=block_cipher,
    noarchive=False,
)
pyz = PYZ(a.pure, a.zipped_data, cipher=block_cipher)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.zipfiles,
    a.datas,
    [],
    name='EmberTower',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    upx_exclude=[],
    runtime_tmpdir=None,
    console=False,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)
