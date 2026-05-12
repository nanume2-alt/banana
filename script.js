// 바나나 익힘 정도 인식 서비스 JavaScript

// 전역 변수 선언
let model; // TensorFlow.js 모델
let video; // 비디오 요소
let canvas; // 캔버스 요소 (이미지 캡처용)
let ctx; // 캔버스 컨텍스트
let countdownInterval; // 카운트다운 인터벌
let labels = ['완숙', '미완숙', '상함']; // 모델의 클래스 라벨

let statusElement; // 현재 상태 메시지 표시 요소

// 페이지 로드 시 초기화
document.addEventListener('DOMContentLoaded', function() {
    // 요소 참조
    video = document.getElementById('video');
    canvas = document.getElementById('canvas');
    ctx = canvas.getContext('2d');
    statusElement = document.getElementById('status');

    // 모델 로드
    loadModel();

    // 카메라 설정
    setupCamera();

    // 이벤트 리스너 설정
    document.getElementById('startBtn').addEventListener('click', startRecognition);
    document.getElementById('retryBtn').addEventListener('click', resetApp);
});

// TensorFlow.js 모델 로드 함수
async function loadModel() {
    try {
        // 로컬 모델 파일에서 모델 로드
        model = await tf.loadLayersModel('./model.json');
        console.log('모델 로드 완료');
    } catch (error) {
        console.error('모델 로드 실패:', error);
        alert('모델 로드에 실패했습니다. 페이지를 새로고침 해주세요.');
    }
}

// 상태 메시지를 업데이트하는 함수
function updateStatus(message) {
    if (statusElement) {
        statusElement.textContent = message;
    }
}

// 카메라 설정 함수
async function setupCamera() {
    try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            throw new Error('getUserMedia를 지원하지 않는 브라우저입니다. 최신 브라우저로 접속해주세요.');
        }

        // 보안 연결 검사: HTTPS 또는 localhost 이어야 카메라 접근 가능
        const isLocalhost = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
        if (!window.isSecureContext && !isLocalhost) {
            throw new Error('HTTPS 연결이 필요합니다. 모바일에서는 HTTPS로 접속해야 카메라를 사용할 수 있습니다.');
        }

        // 사용자 미디어 스트림 요청 (카메라)
        const stream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: { ideal: 'environment' } // 후면 카메라 우선
            },
            audio: false
        });

        // 비디오 요소에 스트림 연결
        video.srcObject = stream;
        video.muted = true;

        // 비디오 재생을 명시적으로 요청
        await video.play();

        updateStatus('카메라 연결 완료. 인식을 시작하려면 버튼을 누르세요.');
        console.log('카메라 설정 완료');
    } catch (error) {
        console.error('카메라 접근 실패:', error);
        updateStatus('카메라 접근 실패: 권한 또는 보안 연결을 확인하세요.');
        alert('카메라에 접근할 수 없습니다. 카메라 권한을 확인하고 HTTPS로 접속했는지 확인해주세요.');
    }
}

// 인식 시작 함수
function startRecognition() {
    // 시작 버튼 비활성화
    document.getElementById('startBtn').disabled = true;

    // 3초 카운트다운 시작
    let countdown = 3;
    const countdownElement = document.getElementById('countdown');
    countdownElement.textContent = countdown;

    countdownInterval = setInterval(() => {
        countdown--;
        if (countdown > 0) {
            countdownElement.textContent = countdown;
        } else {
            // 카운트다운 종료, 이미지 캡처 및 예측
            clearInterval(countdownInterval);
            countdownElement.textContent = '';
            captureAndPredict();
        }
    }, 1000);
}

// 이미지 캡처 및 예측 함수
async function captureAndPredict() {
    try {
        // 캔버스 크기 설정 (모델 입력 크기)
        canvas.width = 224;
        canvas.height = 224;

        // 비디오 프레임을 캔버스에 그리기
        ctx.drawImage(video, 0, 0, 224, 224);

        // 캔버스에서 이미지 데이터 가져오기
        const imageData = ctx.getImageData(0, 0, 224, 224);

        // TensorFlow 텐서로 변환
        let tensor = tf.browser.fromPixels(imageData)
            .resizeNearestNeighbor([224, 224]) // 크기 조정
            .toFloat()
            .div(tf.scalar(255.0)) // 정규화 (0-1)
            .expandDims(); // 배치 차원 추가

        // 모델 예측
        const predictions = await model.predict(tensor);

        // 예측 결과 처리
        const predictionArray = predictions.dataSync();
        const maxIndex = predictionArray.indexOf(Math.max(...predictionArray));
        const result = labels[maxIndex];

        // 결과 표시
        displayResult(result);

        // 음성 출력
        speakResult(result);

        // 다시 인식 버튼 표시
        document.getElementById('retryBtn').style.display = 'inline-block';

        // 메모리 정리
        tensor.dispose();
        predictions.dispose();

    } catch (error) {
        console.error('예측 실패:', error);
        alert('인식에 실패했습니다. 다시 시도해주세요.');
        resetApp();
    }
}

// 결과 표시 함수
function displayResult(result) {
    const resultElement = document.getElementById('result');
    resultElement.textContent = `결과: ${result}`;
    resultElement.style.color = getResultColor(result);
}

// 결과에 따른 색상 반환 함수
function getResultColor(result) {
    switch (result) {
        case '완숙':
            return '#4CAF50'; // 녹색
        case '미완숙':
            return '#FF9800'; // 주황색
        case '상함':
            return '#F44336'; // 빨간색
        default:
            return '#333';
    }
}

// 음성 출력 함수
function speakResult(result) {
    if ('speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(`바나나가 ${result} 상태입니다.`);
        utterance.lang = 'ko-KR'; // 한국어 설정

        // 음성 합성
        window.speechSynthesis.speak(utterance);
    } else {
        console.log('음성 합성이 지원되지 않습니다.');
    }
}

// 앱 리셋 함수
function resetApp() {
    // 카운트다운 정지
    if (countdownInterval) {
        clearInterval(countdownInterval);
    }

    // UI 초기화
    document.getElementById('countdown').textContent = '';
    document.getElementById('result').textContent = '';
    document.getElementById('startBtn').disabled = false;
    document.getElementById('retryBtn').style.display = 'none';
}