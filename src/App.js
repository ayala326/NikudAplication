import React, { useState, useEffect } from "react";
import {
  Button,
  TextField,
  Box,
  Typography,
  Container,
  CssBaseline,
  CircularProgress,
  Tooltip,
  Popover,
} from "@mui/material";
import { useDropzone } from "react-dropzone";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import axios from "axios";

// יצירת נושא עיצוב עם צבעים כחול וזהב
const theme = createTheme({
  palette: {
    primary: {
      main: "#3f51b5", // כחול
    },
    secondary: {
      main: "#ffd700", // זהב
    },
  },
});

function App() {
  const [text, setText] = useState("");
  const [apiResponse, setApiResponse] = useState(null);
  const [file, setFile] = useState(null); // קובץ שנבחר
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // מצבי Popover
  const [anchorEl, setAnchorEl] = useState(null);
  const [selectedWordIndex, setSelectedWordIndex] = useState(null);

  // מצב חדש: המילים המנוקדות שניתן לערוך אותן
  const [editableNikudedWords, setEditableNikudedWords] = useState([]);

  // useEffect לטיפול בעדכון editableNikudedWords כאשר apiResponse משתנה
  useEffect(() => {
    if (apiResponse && apiResponse.nikudedText) {
      setEditableNikudedWords(apiResponse.nikudedText.trim().split(/\s+/));
    } else {
      setEditableNikudedWords([]);
    }
  }, [apiResponse]);

  const handleTextChange = (event) => {
    setText(event.target.value);
    setApiResponse(null);
    setAnchorEl(null);
    setSelectedWordIndex(null);
    setError(null);
    setEditableNikudedWords([]); // איפוס גם כאן
    setFile(null); // איפוס קובץ נבחר
  };

  const handleNikud = async () => {
    setLoading(true);
    setError(null);
    setApiResponse(null);
    setAnchorEl(null);
    setSelectedWordIndex(null);
    setEditableNikudedWords([]);

    if (!text.trim()) {
      setError("אנא הכנס טקסט לניקוד.");
      setLoading(false);
      return;
    }

    try {
      const apiUrl = 'https://localhost:7238/api/Nikud/process';

      console.log("Sending request to:", apiUrl, "with text:", text);

      const response = await axios.post(apiUrl, {
        textContent: text,
      });

      console.log("Response received:", response.data);
      console.log("Full API Response Object:", JSON.stringify(response.data, null, 2));

      if (response.data && response.data.res) {
        setApiResponse(response.data.res);
      } else {
        setError("השרת החזיר פורמט נתונים לא צפוי (חסר השדה 'res').");
        console.error("פורמט נתונים לא צפוי מהשרת (חסר res):", response.data);
      }

    } catch (err) {
      console.error("שגיאה בתקשורת עם השרת:", err);
      if (err.response) {
        setError(`שגיאת שרת: ${err.response.data || err.response.statusText || 'לא ידועה.'}`);
      } else if (err.request) {
        setError('השרת לא מגיב. וודא שהשרת פועל והכתובת נכונה (כולל הגדרות CORS).');
      } else {
        setError('שגיאה ביצירת הבקשה. (ייתכן שמדובר בבעיית רשת).');
      }
    } finally {
      setLoading(false);
      console.log("Loading state set to false.");
    }
  };

  const handleWordClick = (event, wordIndex) => {
    setSelectedWordIndex(wordIndex);
    setAnchorEl(event.currentTarget);
  };

  const handlePopoverClose = () => {
    setAnchorEl(null);
    setSelectedWordIndex(null);
  };

  const replaceNikudedWord = (originalWordIndex, newNikudedForm) => {
    setEditableNikudedWords(prevWords => {
      const newWords = [...prevWords];
      newWords[originalWordIndex] = newNikudedForm;
      return newWords;
    });
    handlePopoverClose();
  };

  const buildMorphologicalAnalysisContent = (wordIndex) => {
    if (apiResponse &&
        apiResponse.allMeanings && apiResponse.allMeanings[wordIndex] && apiResponse.allMeanings[wordIndex].length > 0 &&
        apiResponse.allScors && apiResponse.allScors[wordIndex] && apiResponse.allScors[wordIndex].length > 0)
    {
      const currentRoots = apiResponse.roots; 

      const rootDisplay = (currentRoots && currentRoots[wordIndex] && currentRoots[wordIndex].length > 0)
                          ? `שורש: ${currentRoots[wordIndex]}\n`
                          : "שורש: לא זמין\n";

      const meanings = apiResponse.allMeanings[wordIndex];
      const scors = apiResponse.allScors[wordIndex];

      let combinedEntries = [];
      const maxLength = Math.max(meanings.length, scors.length);
      for (let i = 0; i < maxLength; i++) {
        const meaning = meanings[i] ? meanings[i] : 'אין משמעות';
        const scor = scors[i] ? scors[i] : 'אין ניקוד';
        combinedEntries.push(
          <Typography
            key={`${wordIndex}-${i}`}
            variant="body2"
            sx={{
              cursor: 'pointer',
              '&:hover': {
                color: theme.palette.primary.main,
                textDecoration: 'underline',
              },
              whiteSpace: 'pre-wrap',
            }}
            onClick={() => replaceNikudedWord(wordIndex, scor)}
          >
            {meaning} - {scor}
          </Typography>
        );
      }
      
      return (
        <React.Fragment>
          <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', fontWeight: 'bold' }}>
            {rootDisplay}
          </Typography>
          {combinedEntries}
        </React.Fragment>
      );
    } else {
      return (
        <Typography variant="body2">
          אין נתונים לניתוח מורפולוגי זמינים עבור מילה זו.
        </Typography>
      );
    }
  };

  const handleFileUploadToTextBox = () => {
    setError(null);
    if (!file) {
      setError("אנא בחר קובץ להעלאה.");
      return;
    }

    if (file.type === "text/plain") {
      const reader = new FileReader();
      reader.onload = (e) => {
        setText(e.target.result);
        setFile(null);
      };
      reader.onerror = (e) => {
        console.error("שגיאה בקריאת קובץ:", e);
        setError("שגיאה בקריאת קובץ הטקסט.");
      };
      reader.readAsText(file);
    } else {
      setError("ניתן להעלות קבצי טקסט (.txt) בלבד. לטיפול בקבצי PDF/DOCX יש צורך בפונקציונליות צד-שרת.");
      setFile(null);
    }
  };

  // פונקציה חדשה: הורדת הטקסט המנוקד (הערוך)
  const handleDownloadNikudedText = () => {
    if (editableNikudedWords.length === 0) {
      setError("אין טקסט מנוקד להורדה.");
      return;
    }

    const content = editableNikudedWords.join(' '); // חבר מחדש את המילים המנוקדות עם רווחים
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'nikuded_text.txt'; // שם קובץ ברירת מחדל
    document.body.appendChild(link); // נחוץ עבור Firefox
    link.click();
    document.body.removeChild(link); // ניקוי
    URL.revokeObjectURL(url); // שחרור המשאבים
  };

  const handleFileDownload = () => {
    // זו הפונקציה הקיימת להורדת הקובץ המקורי שנבחר (לא מנוקד)
    if (file) {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = file.name;
      link.click();
    } else {
        setError("אין קובץ מקורי להורדה.");
    }
  };

  const { getRootProps, getInputProps, acceptedFiles } = useDropzone({
    onDrop: (acceptedFiles) => {
      if (acceptedFiles.length > 0) {
        setFile(acceptedFiles[0]);
        setError(null);
      }
    },
    accept: {
      'text/plain': ['.txt'],
    },
    multiple: false,
  });

  const open = Boolean(anchorEl);
  const id = open ? 'morphological-popover' : undefined;

  return (
    <ThemeProvider theme={theme}>
      <Container component="main" maxWidth="xs">
        <CssBaseline />
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            marginTop: 8,
          }}
        >
          <Typography variant="h5" gutterBottom>
            נקדן אוטומטי
          </Typography>

          <TextField
            label="הכנס טקסט"
            multiline
            rows={4}
            variant="outlined"
            value={text}
            onChange={handleTextChange}
            fullWidth
            margin="normal"
            disabled={loading}
          />

          <Button
            variant="contained"
            color="primary"
            onClick={handleNikud}
            fullWidth
            sx={{ marginBottom: 2 }}
            disabled={loading}
          >
            {loading ? <CircularProgress size={24} color="inherit" /> : 'נקד'}
          </Button>

          {loading && (
            <Typography variant="body1" color="text.secondary" sx={{ mt: 2 }}>
              מנקד את הטקסט...
            </Typography>
          )}

          {error && (
            <Typography variant="body1" color="error" sx={{ mt: 2 }}>
              {error}
            </Typography>
          )}

          {/* הצגת המשפט המנוקד עם מילים לחיצות */}
          {apiResponse && apiResponse.nikudedText && (
            <Box sx={{ mt: 2, p: 2, border: '1px solid #3f51b5', borderRadius: '5px', width: '100%' }}>
              <Typography variant="h6" gutterBottom>
                טקסט מנוקד:
              </Typography>
              <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
                {editableNikudedWords.map((word, index) => (
                  <Tooltip key={`tooltip-${index}`} title={`לחץ לניתוח של "${word}"`} arrow>
                    <span
                      key={index}
                      onClick={(e) => handleWordClick(e, index)}
                      style={{
                        cursor: 'pointer',
                        marginRight: '5px',
                      }}
                    >
                      {word}
                    </span>
                  </Tooltip>
                ))}
              </Typography>
            </Box>
          )}

          {/* Popover להצגת הניתוח המורפולוגי */}
          <Popover
            id={id}
            open={open}
            anchorEl={anchorEl}
            onClose={handlePopoverClose}
            anchorOrigin={{
              vertical: 'bottom',
              horizontal: 'left',
            }}
            transformOrigin={{
              vertical: 'top',
              horizontal: 'left',
            }}
            disableEnforceFocus
          >
            <Box sx={{ p: 2, maxWidth: '300px' }}>
              {selectedWordIndex !== null && buildMorphologicalAnalysisContent(selectedWordIndex)}
            </Box>
          </Popover>

          {/* הגדרת העלאת קבצים באמצעות useDropzone */}
          <div {...getRootProps()} style={{ border: '2px dashed #3f51b5', padding: '20px', width: '100%', marginBottom: '10px', marginTop: '20px' }}>
            <input {...getInputProps()} />
            <Typography variant="body2" color="text.secondary" align="center">
            העלאת קובץ
            </Typography>
            {file && (
              <Typography variant="body2" color="text.primary" align="center" sx={{ mt: 1 }}>
                קובץ נבחר: {file.name}
              </Typography>
            )}
          </div>
          
          {/* כפתור לטעינת הקובץ לתיבת הטקסט */}
          <Button
            variant="contained"
            color="primary"
            onClick={handleFileUploadToTextBox}
            fullWidth
            sx={{ marginBottom: 1 }}
            disabled={!file || loading}
          >
            טען קובץ לתיבת הטקסט
          </Button>

          {/* כפתור חדש להורדת הטקסט המנוקד (הערוך) */}
          <Button
            variant="contained"
            color="primary"
            onClick={handleDownloadNikudedText}
            fullWidth
            sx={{ marginBottom: 1 }}
            disabled={editableNikudedWords.length === 0 || loading} // מושבת אם אין טקסט מנוקד
          >
            הורד טקסט מנוקד
          </Button>

          {/* הכפתור המקורי להורדת הקובץ (שנבחר במקור ולא מנוקד) */}
          <Button
            variant="contained"
            color="primary"
            onClick={handleFileDownload}
            fullWidth
            disabled={!file || loading} // עדיין מושבת אם אין קובץ מקורי
          >
            הורד קובץ (מקורי, לא מנוקד)
          </Button>
        </Box>
      </Container>
    </ThemeProvider>
  );
}

export default App;