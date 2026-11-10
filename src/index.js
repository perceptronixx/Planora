import dotenv from "dotenv"
import app from "./app.js"
import connectDB  from "./db/databse.js"

dotenv.config({
    path: "./.env",
});


const port = process.env.PORT || 3000;

connectDB()
    .then(() => {
        app.listen(port, () => {
    console.log(`app running on port ${port}`)
});
    })
    .catch((err) => {
        console.error("MongoDB conection error", err)
        process.exit(1)
    })



