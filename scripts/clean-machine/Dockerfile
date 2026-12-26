# A Linux machine nobody used before: the app from its own .deb, Node for the agents, and no Claude.
FROM node:24-bookworm-slim
# For the test: a screen, and a window manager and keys for the quit question, a window of the system's. And
# two things of every desktop: libasound2, which the package only recommends, and libglib2.0-bin, without which apt meets
# Electron's need of a trash program with half of KDE, for minutes.
RUN apt-get update && apt-get install -y --no-install-recommends xvfb xauth openbox xdotool imagemagick procps libglib2.0-bin libasound2
# As a person installs it. What the app needs beyond this has to be in the package's own dependencies.
RUN --mount=type=bind,source=dashboard.deb,target=/tmp/dashboard.deb \
  apt-get install -y --no-install-recommends /tmp/dashboard.deb
COPY stand-in /opt/stand-in
COPY opencode /usr/local/bin/opencode
COPY driver /opt/driver
RUN useradd --create-home --shell /bin/bash person
USER person
# A login sets these; a container has none.
ENV SHELL=/bin/bash USER=person LANG=C.UTF-8
WORKDIR /home/person
CMD ["xvfb-run", "-s", "-screen 0 1400x900x24", "node", "/opt/driver/clean-machine/drive.mjs"]
