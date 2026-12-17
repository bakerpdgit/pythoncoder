# Times tables quiz
questions = ["What is 7 x 8?", "What is 12 x 12?", "What is 6 x 9?"]
answers = [56, 144, 54]
score = 0
# start
for index in range(len(questions)):
    reply = input(questions[index] + " ")
    while not reply.isdigit():
        print("Please type a whole number")
        reply = input(questions[index] + " ")
    if not reply.isdigit(): #distractor
# end
    # Mark the answer
# start
    if int(reply) == answers[index]:
        score = score + 1
        print("Correct! Your score is " + str(score))
    else:
        print("Wrong: the answer is " + str(answers[index]))
    if reply == answers[index]: #distractor
# end
print("You scored " + str(score) + " out of " + str(len(questions)))
