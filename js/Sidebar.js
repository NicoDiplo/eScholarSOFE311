const sidebar = document.querySelector('.sidebar');

function openSidebar() {
    sidebar.style.display = 'flex';
}

function closeSidebar() {
    sidebar.style.display = 'none';
}

document.querySelector('.menuButton button').addEventListener('click', openSidebar);
document.querySelector('.closeButton button').addEventListener('click', closeSidebar);

// Close the sidebar when a link inside it is tapped
sidebar.querySelectorAll('a').forEach(link => link.addEventListener('click', closeSidebar));

// Close with the Escape key
document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeSidebar();
});