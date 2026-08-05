OUTIL D'ETAT DU PROJET DEVELOPPEUR QUEBEC
=========================================

Commande recommandee :

Set-Location -LiteralPath "C:\Users\malri\dev-quebec"

powershell.exe -NoProfile -ExecutionPolicy Bypass `
    -File ".\OUTILS\GENERER_ETAT_PROJET.ps1" `
    -ProjectPath "C:\Users\malri\dev-quebec"

Le script cree un dossier et un ZIP dans :
C:\Users\malri\dev-quebec\_rapports_etat

Le fichier a transmettre dans la conversation porte un nom semblable a :
dev-quebec-etat-2026-08-05-091500.zip

Le script ne lance aucun test, build ou deploiement.
Il exclut les dependances installees, les builds, Git, les sauvegardes et les fichiers sensibles.
