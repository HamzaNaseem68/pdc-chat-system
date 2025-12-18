const express = require("express");
const bodyParser = require("body-parser");

const app = express();
app.use(bodyParser.json());

app.get("/", (req, res) => {
res.send("API Gateway Running");
});

const PORT = 3000;
app.listen(PORT, () => {
console.log("API Gateway running on port " + PORT);
});

Run:
node index.js