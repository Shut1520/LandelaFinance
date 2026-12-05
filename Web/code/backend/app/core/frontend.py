"""Service du frontend construit par FastAPI (AR-02) : un seul processus, un seul port.

Les chemins /api restent à l'API. Un fichier existant du dossier construit est servi ;
un chemin sans extension (route du frontend) reçoit index.html ; un fichier absent
(/assets/x.js) reçoit 404, jamais une page HTML à la place d'un script.
"""
from __future__ import annotations

from pathlib import Path, PurePosixPath

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse


def installer_frontend(app: FastAPI, dossier: Path | None) -> bool:
    if dossier is None or not (dossier / "index.html").is_file():
        return False
    racine = dossier.resolve()
    index = racine / "index.html"

    def _frontend(chemin: str) -> FileResponse:
        if chemin == "api" or chemin.startswith("api/"):
            raise HTTPException(status_code=404)
        if chemin:
            try:
                fichier = (racine / chemin).resolve()
            except (ValueError, OSError):  # octet nul, nom invalide
                raise HTTPException(status_code=404) from None
            if fichier.is_relative_to(racine) and fichier.is_file():
                return FileResponse(fichier)
            if PurePosixPath(chemin).suffix:
                raise HTTPException(status_code=404)
        return FileResponse(index)

    app.add_api_route("/{chemin:path}", _frontend, methods=["GET", "HEAD"], include_in_schema=False)
    return True
