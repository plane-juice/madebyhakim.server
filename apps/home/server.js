
const express = require('express');

const app = express();
const PORT = 3000;


app.get('/', (req, res) => {
    res.send('working');
});


  
// Export the app for testing
module.exports = app;

// Only start listening when executed directly
if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
}
