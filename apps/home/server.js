
const express = require('express');
const path = require('path');
const app = express();
require('dotenv').config();

const PORT = Number(process.env.PORT) ;


app.use(express.static(path.join(__dirname, 'frontend')));


  
// Export the app for testing
module.exports = app;

// Only start listening when executed directly
if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
}
