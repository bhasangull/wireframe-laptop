import {mount} from 'svelte';
import WireLaptop from './components/lab/WireLaptop.svelte';

const locale = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en';
document.documentElement.lang = locale;
mount(WireLaptop, {target:document.getElementById('app')!,props:{locale}});

