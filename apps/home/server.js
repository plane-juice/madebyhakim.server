
const express = require('express');
const app = express();
require('dotenv').config();

const PORT = Number(process.env.PORT) ;


app.get('/', (req, res) => {
    express.static('frontend');
});


  
// Export the app for testing
module.exports = app;

// Only start listening when executed directly
if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
}
