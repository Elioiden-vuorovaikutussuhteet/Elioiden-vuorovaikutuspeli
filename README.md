# BioChaos / Organism Interaction Game

[![codecov](https://codecov.io/github/Elioiden-vuorovaikutussuhteet/Elioiden-vuorovaikutuspeli/graph/badge.svg?token=Q1J3R7U0PT)](https://codecov.io/github/Elioiden-vuorovaikutussuhteet/Elioiden-vuorovaikutuspeli)

An educational game about microbiological organisms and their relationships built with React + TypeScript.

[Documentation and instructions](https://github.com/Elioiden-vuorovaikutussuhteet/Elioiden-vuorovaikutuspeli/wiki)

## Usage

### Production

<https://eliopeli-prod.ext.ocp-prod-0.k8s.it.helsinki.fi/>

### Staging

<https://eliopeli-staging.ext.ocp-test-0.k8s.it.helsinki.fi/>

### Docker image

<https://github.com/Elioiden-vuorovaikutussuhteet/Elioiden-vuorovaikutuspeli/pkgs/container/elioiden-vuorovaikutuspeli>

## Using Docker for development

1. Install [docker and docker compose](https://docs.docker.com/engine/install/). Optionally, add yourself to the docker user group [following the instructions](https://docs.docker.com/engine/install/linux-postinstall/). This way you won't need sudo.
2. Clone the repository.
3. Optionally, create a .env file following the .env.example template and edit the environment variable values. Otherwise, the defaults are used.
4. Open a terminal in the repository folder. Run the command

```bash
docker compose up
```

5. The containers are built and started. There are three containers: eliöpeli, server and db.
6. The game opens at <http://localhost:5173>. You can stop it in the terminal with ctrl + c. The admin panel is available at <http://localhost:5173/login>.
7. The container updates automatically when the code is changed, so it doesn't need to be restarted between most changes. However, not all changes are picked up. In that case, you can force the containers to be rebuilt on startup with the command

```bash
docker compose up --build -V
```

8. If you want to clear the database, you need to remove its volume with the command

```bash
docker compose down -v
```

You can check the state of the database using curl and jq with the command

```bash
curl -s http://localhost:3000/api/configs/ | jq
```

## Local

Requirements:

- Node.js
- npm

Clone the repository:

- git clone <https://github.com/Elioiden-vuorovaikutussuhteet/Elioiden-vuorovaikutuspeli.git>

Go to the repository:

- cd Elioiden-vuorovaikutuspeli

Install dependencies:

- npm install

Start the development server:

- npm run dev

The page URL should be printed, e.g. <http://localhost:5173/>

For the admin page:

Start the backend server in a second terminal window:

- npm run server

Go to e.g. <http://localhost:5173/admin>
