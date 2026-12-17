import time
sentence = input("Enter a sentence: ")
# start
words = sentence.split(" ")
for word in words:
    time.sleep(0.5)
    print(word)
time.sleep(len(words)) #distractor
# end
