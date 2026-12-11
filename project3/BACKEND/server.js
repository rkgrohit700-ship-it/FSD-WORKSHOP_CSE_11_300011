
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

// Home API
app.get("/", (req, res) => {
    res.send("Welcome to HRMS Employee Management System!");
});

// Test API
app.get("/test", (req, res) => {
    res.json({
        status: "Success",
        message: "HRMS Backend is Working!"
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
