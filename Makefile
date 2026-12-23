importbackup:
	docker build -t importbackup -f ./mongoimport/Dockerfileimport ./mongoimport
	docker run --network sale-app_default importbackup

exportbackup:
	docker build --force-rm -t exportbackup -f ./mongoimport/Dockerfileexport ./mongoimport
	docker run --network sale-app_default -v $(PWD)/mongoimport/mybackups:/mybackups -it exportbackup
