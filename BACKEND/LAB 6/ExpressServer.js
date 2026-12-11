
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

import connectDB from "./db.js";
import Student from "./models/student.js";

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Request logger
app.use((req, res, next) => {
    const start = Date.now();

    res.on("finish", () => {
        const duration = Date.now() - start;
        const size = res.getHeader("Content-Length") || 0;

        console.log(
            `${req.method} ${req.originalUrl} → ${res.statusCode} | ${size} bytes | ${duration} ms`
        );
    });

    next();
});

// Temporary user data
let userData = [
    { id: 1, name: "rohit kumar", phone: "55653128", email: "rohit@gmail.com" },
    { id: 2, name: "mohit kumar", phone: "788854857", email: "mohit@gmail.com" },
    { id: 3, name: "sushil Sharma", phone: "2937536087", email: "sushil@gmail.com" },
    { id: 4, name: "Abhi Sehrawat", phone: "7827893273", email: "abhi@gmail.com" }
];

// HOME API
app.get("/", (req, res) => {
    res.status(200).json({
        message: "Welcome to user API"
    });
});

// GET ALL USERS
app.get("/user", (req, res) => {
    res.status(200).json({
        message: "All users fetched successfully",
        users: userData
    });
});

// GET USER IDS
app.get("/user/ids", (req, res) => {
    const ids = userData.map(user => user.id);

    res.status(200).json({
        message: "All user IDs fetched successfully",
        ids
    });
});

// GET USER BY ID
app.get("/user/:id", (req, res) => {
    const id = parseInt(req.params.id);

    const user = userData.find(user => user.id === id);

    if (!user) {
        return res.status(404).json({
            error: "User not found"
        });
    }

    res.status(200).json({
        message: "User fetched successfully",
        user
    });
});

// CREATE USER
app.post("/create", (req, res) => {
    try {
        const { name, email, phone } = req.body;

        const newUser = {
            id: userData.length + 1,
            name,
            email,
            phone
        };

        userData.push(newUser);

        res.status(201).json({
            message: "User created successfully",
            newUser
        });

    } catch (error) {
        res.status(500).json({
            error: error.message
        });
    }
});

// UPDATE USER
app.put("/user/:id", (req, res) => {
    const id = parseInt(req.params.id);

    const index = userData.findIndex(user => user.id === id);

    if (index === -1) {
        return res.status(404).json({
            error: "User not found"
        });
    }

    userData[index] = {
        ...userData[index],
        ...req.body
    };

    res.status(200).json({
        message: "User updated successfully",
        user: userData[index]
    });
});

// DELETE USER
app.delete("/user/:id", (req, res) => {
    const id = parseInt(req.params.id);

    const newData = userData.filter(user => user.id !== id);

    if (newData.length === userData.length) {
        return res.status(404).json({
            error: "User not found"
        });
    }

    userData = newData;

    res.status(200).json({
        message: "User deleted successfully"
    });
});

// --------------------------------
// STUDENT APIs - MONGODB
// --------------------------------

// POST STUDENT
app.post("/students", async (req, res) => {
    try {
        const student = await Student.create({
            name: req.body.name,
            email: req.body.email,
            course: req.body.course
        });

        res.status(201).json({
            message: "Student created successfully",
            student
        });

    } catch (error) {
        res.status(500).json({
            error: error.message
        });
    }
});

// GET ALL STUDENTS
app.get("/students", async (req, res) => {
    try {
        const students = await Student.find();

        res.status(200).json({
            message: "Students fetched successfully",
            students
        });

    } catch (error) {
        res.status(500).json({
            error: error.message
        });
    }
});

// --------------------------------
// CONNECT DATABASE AND START SERVER
// --------------------------------

const startServer = async () => {
    try {
        await connectDB();

        app.listen(port, () => {
            console.log(`Server is running on port ${port}`);
        });

    } catch (error) {
        console.error("Failed to start server:", error.message);
        process.exit(1);
    }
};

startServer();
