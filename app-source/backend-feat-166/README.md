# Joe Green

Order and inventory management application.

## Quick Start

Copy .env.example to be .env and do some adjusments
```
cp .env.example .env
```

Perform database migration and seeds execution;
```
yarn db:migrate
yarn db:seed:all
```

Install all packages
```
yarn install
```

Run the service
```
yarn dev
```

For local quick run, open your web browser to
```
http://localhost:[port]
```

## Build Production Release

Build application into native (javascript) bundle package
```
yarn build
```

Run the application that has been build
```
yarn start
```

For local quick run, open your web browser to
```
http://localhost:[port]
```