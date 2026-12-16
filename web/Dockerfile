FROM nginx:alpine
COPY web/nginx.conf /etc/nginx/conf.d/default.conf
COPY web/game/index.html web/game/site.css web/game/app.js web/game/compose.js web/game/model.js web/game/views.js /usr/share/nginx/html/game/
COPY Assets/character/walking.js Assets/character/walking.css /usr/share/nginx/html/game/
COPY web/game/audio/ /usr/share/nginx/html/game/audio/
COPY web/game/sound.js web/game/archive.js /usr/share/nginx/html/game/
COPY web/game/fonts/Mali-SemiBold.ttf web/game/fonts/OFL.txt /usr/share/nginx/html/game/fonts/
COPY Assets/lobby/final/ /usr/share/nginx/html/art/lobby/
COPY Assets/character/final/ /usr/share/nginx/html/art/character/
COPY Assets/creatures/final/ /usr/share/nginx/html/art/creatures/
COPY Assets/ui/final/ /usr/share/nginx/html/art/ui/
COPY Assets/lobby/final/hall_background_v001.png Assets/ui/final/paper_background_v001.png /usr/share/nginx/html/art/
