import express from "express";
import dotenv from "dotenv";
import { initDB } from "./config/db.js";
import rateLimiter from "./middleware/rateLimiter.js";

import transactionRoute from "./routes/transactionsRoute.js"

dotenv.config();

const app = express();

// built-in middleware
app.use(express.json());

// our custom middleware to controller requests per user
app.use(rateLimiter);

// our custom simple middleware
// app.use((req,res,next) => {
//     console.log("hey we hit a req, the method is", req.method);
//     next();
// });

const PORT = process.env.PORT;

app.use("/api/transactions", transactionRoute)

initDB().then(() => {
    app.listen(PORT, () => {
        console.log("Server is up and running on PORT:5000");
    });
});