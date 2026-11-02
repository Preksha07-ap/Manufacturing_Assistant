from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status

from ai_engine.rag.qdrant_store import search_chunks


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def manufacturing_search(request):
    """
    Search manufacturing manuals using Qdrant semantic search.
    """

    question = request.data.get('question')
    machine_id = request.data.get('machine_id')
    manual_id = request.data.get('manual_id')
    if not question:
        return Response(
            {
                "error": "Please provide a question."
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        results = search_chunks(
            question,
            limit=3,
            machine_id=machine_id,
             manual_id=manual_id
            )

        response_data = []

        for result in results:
            response_data.append({
                "section": result.payload.get("title"),
                "content": result.payload.get("content"),
                "score": result.score
            })

        return Response({
            "question": question,
            "results": response_data
        })

    except Exception as e:
        print("MANUFACTURING SEARCH ERROR:", repr(e))
        return Response(
            {
                "error": "An internal server error occurred while processing your request."
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )