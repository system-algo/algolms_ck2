import React from 'react';
import {createRoot} from 'react-dom/client';
import TabletKingdomPage from '../src/pages/TabletKingdomPage.jsx';
import {TABLET_KINGDOM_LESSONS} from '../src/lib/tabletKingdom.js';
const params=new URLSearchParams(location.search);
createRoot(document.getElementById('root')).render(<TabletKingdomPage lesson={TABLET_KINGDOM_LESSONS[0]} role={params.get('role')||'student'} onBackToCourse={()=>{location.hash='back';}}/>);
